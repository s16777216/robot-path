// Core types for robot simulation
export interface Point {
    x: number;
    y: number;
}

export type LockState = 'FREE' | 'RESERVED' | 'LOCKED';

export interface GridNode {
    id: string;
    x: number;
    y: number;
    isObstacle: boolean;
    lockState: LockState;
    lockedBy?: string; // Robot ID
    zoneId?: string;
}

export interface PathNode extends Point {
    nodeId: string;
}

export type RobotStatus = 'IDLE' | 'MOVING' | 'WAITING' | 'ARRIVED';

export interface RobotState {
    id: string;
    currentPos: Point;
    targetPos: Point;
    path: PathNode[];
    currentIndex: number;
    status: RobotStatus;
    color: number;
}
