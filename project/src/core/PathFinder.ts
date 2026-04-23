import type { GridNode, PathNode } from "./types";
import { MapModel } from "./MapModel";
import { Dispatcher } from "./Dispatcher";

export class PathFinder {
  private map: MapModel;

  constructor(map: MapModel) {
    this.map = map;
  }

  public findPath(
    start: GridNode,
    end: GridNode,
    dispatcher?: Dispatcher,
    requestingRobotId?: string,
  ): PathNode[] | null {
    console.log(`[PathFinder] Starting search from ${start.id} to ${end.id}`);
    const openSet: GridNode[] = [start];
    const closedSet: Set<string> = new Set();
    const cameFrom: Map<string, GridNode> = new Map();

    const gScore: Map<string, number> = new Map();
    gScore.set(start.id, 0);

    const fScore: Map<string, number> = new Map();
    fScore.set(start.id, this.heuristic(start, end));

    let iterations = 0;
    const MAX_ITERATIONS = 5000; // 安全閥

    while (openSet.length > 0) {
      iterations++;
      if (iterations > MAX_ITERATIONS) {
        console.error(
          "[PathFinder] Max iterations reached! Possible infinite loop or path too complex.",
        );
        return null;
      }

      // Get node with lowest fScore
      let current = openSet[0];
      let lowestF = fScore.get(current.id) || Infinity;
      let currentIndex = 0;

      for (let i = 1; i < openSet.length; i++) {
        const score = fScore.get(openSet[i].id) || Infinity;
        if (score < lowestF) {
          lowestF = score;
          current = openSet[i];
          currentIndex = i;
        }
      }

      if (current.id === end.id) {
        console.log(`[PathFinder] Path found in ${iterations} iterations`);
        return this.reconstructPath(cameFrom, current);
      }

      openSet.splice(currentIndex, 1);
      closedSet.add(current.id);

      for (const neighbor of this.map.getNeighbors(current)) {
        if (closedSet.has(neighbor.id)) continue;

        // 如果提供了調度器，則檢查該節點是否被其他機器人佔用
        if (
          dispatcher &&
          !dispatcher.isNodeAvailable(neighbor.id, requestingRobotId)
        ) {
          // 只有當該節點不是最終終點時才跳過 (或者終點被佔用也跳過，視需求而定)
          continue;
        }

        // 計算真實距離成本
        const dx = neighbor.x - current.x;
        const dy = neighbor.y - current.y;
        const dist = Math.sqrt(dx * dx + dy * dy) / this.map.cellSize;
        const tentativeGScore = (gScore.get(current.id) || 0) + dist;

        if (tentativeGScore < (gScore.get(neighbor.id) || Infinity)) {
          cameFrom.set(neighbor.id, current);
          gScore.set(neighbor.id, tentativeGScore);
          fScore.set(
            neighbor.id,
            tentativeGScore + this.heuristic(neighbor, end),
          );

          if (!openSet.find((n) => n.id === neighbor.id)) {
            openSet.push(neighbor);
          }
        }
      }
    }

    console.warn(`[PathFinder] No path found after ${iterations} iterations`);
    return null;
  }

  private heuristic(a: GridNode, b: GridNode): number {
    // 使用歐幾里德距離作為啟發函數
    const dx = (a.x - b.x) / this.map.cellSize;
    const dy = (a.y - b.y) / this.map.cellSize;
    return Math.sqrt(dx * dx + dy * dy);
  }

  private reconstructPath(
    cameFrom: Map<string, GridNode>,
    current: GridNode,
  ): PathNode[] {
    const totalPath: PathNode[] = [
      { nodeId: current.id, x: current.x, y: current.y },
    ];
    let curr = current;
    let safety = 0;
    while (cameFrom.has(curr.id) && safety < 1000) {
      curr = cameFrom.get(curr.id)!;
      totalPath.unshift({ nodeId: curr.id, x: curr.x, y: curr.y });
      safety++;
    }
    return totalPath;
  }
}
