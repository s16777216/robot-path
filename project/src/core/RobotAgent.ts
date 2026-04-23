import type { Point, RobotState, PathNode, RobotStatus } from './types';
import { Dispatcher } from './Dispatcher';

export class RobotAgent {
    public state: RobotState;
    private dispatcher: Dispatcher;
    private speed: number = 2;
    private waitTimer: number = 0;
    public needsReplan: boolean = false;

    constructor(id: string, startPos: Point, color: number, dispatcher: Dispatcher) {
        this.state = {
            id,
            currentPos: { ...startPos },
            targetPos: { ...startPos },
            path: [],
            currentIndex: 0,
            status: 'IDLE',
            color
        };
        this.dispatcher = dispatcher;
    }

    public setPath(path: PathNode[]) {
        this.state.path = path;
        this.state.currentIndex = 0;
        this.state.status = 'MOVING';
        this.waitTimer = 0;
        this.needsReplan = false;
    }

    public update(deltaTime: number) {
        if (this.state.status !== 'MOVING' && this.state.status !== 'WAITING') return;

        const targetNode = this.state.path[this.state.currentIndex];
        if (!targetNode) {
            this.state.status = 'ARRIVED';
            return;
        }

        // Try to lock the next node
        const success = this.dispatcher.requestLock(this.state.id, targetNode.nodeId);
        if (!success) {
            this.state.status = 'WAITING';
            this.waitTimer += deltaTime;
            
            // If waiting too long, request a re-plan
            if (this.waitTimer > 100) { 
                console.log(`[RobotAgent] ${this.state.id} waited too long, requesting re-plan...`);
                this.needsReplan = true;
            }
            return;
        }

        this.state.status = 'MOVING';
        this.waitTimer = 0;

        // Move towards target
        const dx = targetNode.x - this.state.currentPos.x;
        const dy = targetNode.y - this.state.currentPos.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < this.speed) {
            this.state.currentPos.x = targetNode.x;
            this.state.currentPos.y = targetNode.y;
            
            if (this.state.currentIndex > 0) {
                const prevNode = this.state.path[this.state.currentIndex - 1];
                this.dispatcher.releaseLock(this.state.id, prevNode.nodeId);
            }

            this.state.currentIndex++;
            if (this.state.currentIndex >= this.state.path.length) {
                this.state.status = 'ARRIVED';
                const lastNode = this.state.path[this.state.currentIndex - 1];
                this.dispatcher.releaseLock(this.state.id, lastNode.nodeId);
            }
        } else {
            this.state.currentPos.x += (dx / distance) * this.speed;
            this.state.currentPos.y += (dy / distance) * this.speed;
        }
    }
}
