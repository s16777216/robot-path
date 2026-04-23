import type { Point, RobotState, PathNode } from "./types";
import { Dispatcher } from "./Dispatcher";

export class RobotAgent {
  public state: RobotState;
  private dispatcher: Dispatcher;
  private initialPos: Point;
  private initialTasks: Point[] = []; // 儲存所有指派過的任務點

  // 物理屬性
  private currentSpeed: number = 0;
  private maxSpeed: number = 2;
  private acceleration: number = 0.1;
  private deceleration: number = 0.15;

  private waitTimer: number = 0;
  private replanThreshold: number = 100;
  private waitCount: number = 0; // 記錄連續等待失敗的次數
  public needsReplan: boolean = false;

  constructor(
    id: string,
    startPos: Point,
    color: number,
    dispatcher: Dispatcher,
    priority: number,
  ) {
    this.initialPos = { ...startPos };
    this.state = {
      id,
      currentPos: { ...startPos },
      targetPos: { ...startPos },
      path: [],
      currentIndex: 0,
      status: "IDLE",
      color,
      rotation: 0,
      priority,
      createdAt: Date.now(),
      taskQueue: [],
    };
    this.dispatcher = dispatcher;

    // 優先級越高，速度越快 (2.0 ~ 4.0)
    this.maxSpeed = 2 + priority * 0.2;

    this.resetReplanThreshold();
  }

  public addTask(pos: Point) {
    this.state.taskQueue.push(pos);
    this.initialTasks.push({ ...pos }); // 備份任務

    // 只有在完全沒有任務執行（ARRIVED）時，才立即切換到 IDLE 並規劃第一個目標
    if (this.state.status === "ARRIVED") {
      const nextTask = this.state.taskQueue.shift()!;
      this.state.targetPos = nextTask;
      this.state.status = "IDLE";
      this.needsReplan = true;
    }
  }

  public resetToInitial() {
    this.state.currentPos = { ...this.initialPos };

    // 從備份中還原任務清單
    if (this.initialTasks.length > 0) {
      const tasks = JSON.parse(JSON.stringify(this.initialTasks));
      this.state.targetPos = tasks.shift();
      this.state.taskQueue = tasks;
      this.state.status = "IDLE";
      this.needsReplan = true;
    } else {
      this.state.targetPos = { ...this.initialPos };
      this.state.taskQueue = [];
      this.state.status = "IDLE";
      this.needsReplan = false;
    }

    this.state.currentIndex = 0;
    this.state.path = [];
    this.currentSpeed = 0;
    this.waitTimer = 0;
    this.waitCount = 0;
    this.resetReplanThreshold();
  }

  private resetReplanThreshold() {
    // 優先級越高，反應越快 (反應時間越短，立即找新路)
    // 優先級 10: 約 30 幀就重算
    // 優先級 1: 約 400 幀才重算 (傾向原地等待禮讓)
    const base = (11 - this.state.priority) * 40 + Math.random() * 50;
    const multiplier = Math.pow(1.5, this.waitCount);
    this.replanThreshold = base * multiplier;
  }

  // 當重算路徑失敗或需要繼續等待時呼叫
  public incrementWaitCount() {
    this.waitCount++;
    this.resetReplanThreshold();
    this.waitTimer = 0; // 重置計時器重新等待
  }

  public setPath(path: PathNode[]) {
    this.state.path = path;
    this.state.currentIndex = 0;
    this.state.status = "MOVING";
    this.waitTimer = 0;
    this.waitCount = 0; // 成功移動，重置失敗次數
    this.needsReplan = false;
    this.resetReplanThreshold();

    // 如果是第一次設定路徑，紀錄為初始任務
    if (this.initialTasks.length === 0 && path.length > 0) {
      const lastNode = path[path.length - 1];
      this.initialTasks.push({ x: lastNode.x, y: lastNode.y });
    }

    // 關鍵：立刻鎖定起點
    if (path.length > 0) {
      this.dispatcher.requestLock(this.state.id, path[0].nodeId);
    }
  }

  public update(deltaTime: number) {
    if (this.state.status !== "MOVING" && this.state.status !== "WAITING") {
      this.currentSpeed = 0;
      return;
    }

    const targetNode = this.state.path[this.state.currentIndex];
    if (!targetNode) {
      this.state.status = "ARRIVED";
      this.currentSpeed = 0;
      return;
    }

    // 嘗試申請當前目標節點的鎖 (如果還沒拿到的話)
    const hasLock = this.dispatcher.requestLock(
      this.state.id,
      targetNode.nodeId,
    );

    if (!hasLock) {
      this.state.status = "WAITING";
      this.waitTimer += deltaTime;
      // 減速停止
      this.currentSpeed = Math.max(
        0,
        this.currentSpeed - this.deceleration * deltaTime,
      );

      if (this.waitTimer > this.replanThreshold) this.needsReplan = true;
      return;
    }

    this.state.status = "MOVING";
    this.waitTimer = 0;

    // 1. Calculate Distances and Angles
    const dx = targetNode.x - this.state.currentPos.x;
    const dy = targetNode.y - this.state.currentPos.y;
    const distanceToNext = Math.sqrt(dx * dx + dy * dy);
    const targetAngle = Math.atan2(dy, dx);

    // 2. Calculate Distance to FINAL goal
    const lastNode = this.state.path[this.state.path.length - 1];
    const distToFinalX = lastNode.x - this.state.currentPos.x;
    const distToFinalY = lastNode.y - this.state.currentPos.y;
    const distanceToFinal = Math.sqrt(
      distToFinalX * distToFinalX + distToFinalY * distToFinalY,
    );

    // 3. Smooth Rotation (轉向插值)
    const rotationSpeed = 0.15 * deltaTime;
    let angleDiff = targetAngle - this.state.rotation;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;

    if (Math.abs(angleDiff) < rotationSpeed) {
      this.state.rotation = targetAngle;
    } else {
      this.state.rotation += Math.sign(angleDiff) * rotationSpeed;
    }

    // 4. Speed Control Logic
    let desiredSpeed = this.maxSpeed;

    // 4a. Decelerate when approaching FINAL goal (煞車曲線)
    const brakingDistance = 60; // 進入 60 像素內開始減速
    if (distanceToFinal < brakingDistance) {
      desiredSpeed = Math.min(
        desiredSpeed,
        (distanceToFinal / brakingDistance) * this.maxSpeed + 0.2,
      );
    }

    // 4b. Decelerate when turning sharply (過彎減速)
    if (Math.abs(angleDiff) > Math.PI / 6) {
      // 角度差大於 30 度
      desiredSpeed = Math.min(desiredSpeed, this.maxSpeed * 0.4);
    }

    // 4c. Update currentSpeed based on acceleration/deceleration
    if (this.currentSpeed < desiredSpeed) {
      this.currentSpeed = Math.min(
        desiredSpeed,
        this.currentSpeed + this.acceleration * deltaTime,
      );
    } else if (this.currentSpeed > desiredSpeed) {
      this.currentSpeed = Math.max(
        desiredSpeed,
        this.currentSpeed - this.deceleration * deltaTime,
      );
    }

    // 5. Apply Movement
    if (
      distanceToNext < this.currentSpeed * deltaTime &&
      this.currentSpeed < 1
    ) {
      // Very close and slow -> Snap to target
      this.state.currentPos.x = targetNode.x;
      this.state.currentPos.y = targetNode.y;
      this.advanceToNextNode();
    } else {
      this.state.currentPos.x +=
        Math.cos(this.state.rotation) * this.currentSpeed * deltaTime;
      this.state.currentPos.y +=
        Math.sin(this.state.rotation) * this.currentSpeed * deltaTime;

      // Check if we passed the node
      if (distanceToNext < this.maxSpeed) {
        this.advanceToNextNode();
      }
    }
  }

  private advanceToNextNode() {
    // 進入新節點，釋放上一個節點的鎖
    if (this.state.currentIndex > 0) {
      const prevNode = this.state.path[this.state.currentIndex - 1];
      this.dispatcher.releaseLock(this.state.id, prevNode.nodeId);
    }

    this.state.currentIndex++;

    if (this.state.currentIndex >= this.state.path.length) {
      // 抵達最終終點 - 關鍵：不釋放最後一個鎖

      if (this.state.taskQueue.length > 0) {
        // 還有下一個任務
        const nextTask = this.state.taskQueue.shift()!;
        this.state.targetPos = nextTask;
        this.state.status = "IDLE";
        this.needsReplan = true;
      } else {
        this.state.status = "ARRIVED";
        this.currentSpeed = 0;
      }
    }
  }
}
