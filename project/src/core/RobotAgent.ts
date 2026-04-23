import type { Point, RobotState, PathNode } from "./types";
import { Dispatcher } from "./Dispatcher";

export class RobotAgent {
  public state: RobotState;
  private dispatcher: Dispatcher;
  private speed: number = 2;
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
    };
    this.dispatcher = dispatcher;
    this.resetReplanThreshold();
  }

  private resetReplanThreshold() {
    // 優先級越高，等待越久才決定繞路 (堅持走原路徑)
    // 優先級 1: ~100 幀就決定繞路
    // 優先級 10: ~1000 幀才決定繞路
    const base = this.state.priority * 100 + Math.random() * 100;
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
  }

  public update(deltaTime: number) {
    if (this.state.status !== "MOVING" && this.state.status !== "WAITING")
      return;

    const targetNode = this.state.path[this.state.currentIndex];
    if (!targetNode) {
      this.state.status = "ARRIVED";
      return;
    }

    // Try to lock the next node
    const success = this.dispatcher.requestLock(
      this.state.id,
      targetNode.nodeId,
    );
    if (!success) {
      this.state.status = "WAITING";
      this.waitTimer += deltaTime;
      if (this.waitTimer > this.replanThreshold) this.needsReplan = true;
      return;
    }

    this.state.status = "MOVING";
    this.waitTimer = 0;

    // 1. Calculate Target Angle
    const dx = targetNode.x - this.state.currentPos.x;
    const dy = targetNode.y - this.state.currentPos.y;
    const targetAngle = Math.atan2(dy, dx);
    const distance = Math.sqrt(dx * dx + dy * dy);

    // 2. Smooth Rotation (轉向插值)
    const rotationSpeed = 0.1 * deltaTime;
    let diff = targetAngle - this.state.rotation;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;

    if (Math.abs(diff) < rotationSpeed) {
      this.state.rotation = targetAngle;
    } else {
      this.state.rotation += Math.sign(diff) * rotationSpeed;
    }

    // 3. Move only if pointing roughly in the right direction (Optional, let's just move)
    if (distance < this.speed) {
      this.state.currentPos.x = targetNode.x;
      this.state.currentPos.y = targetNode.y;

      if (this.state.currentIndex > 0) {
        const prevNode = this.state.path[this.state.currentIndex - 1];
        this.dispatcher.releaseLock(this.state.id, prevNode.nodeId);
      }

      this.state.currentIndex++;
      if (this.state.currentIndex >= this.state.path.length) {
        this.state.status = "ARRIVED";
        const lastNode = this.state.path[this.state.currentIndex - 1];
        this.dispatcher.releaseLock(this.state.id, lastNode.nodeId);
      }
    } else {
      // Forward movement
      this.state.currentPos.x += Math.cos(this.state.rotation) * this.speed;
      this.state.currentPos.y += Math.sin(this.state.rotation) * this.speed;
    }
  }
}
