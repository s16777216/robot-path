import type { GridNode, LockState } from './types';
import { MapModel } from './MapModel';

export class Dispatcher {
    private map: MapModel;

    constructor(map: MapModel) {
        this.map = map;
    }

    public requestLock(robotId: string, nodeId: string): boolean {
        const node = this.findNodeById(nodeId);
        if (!node) return false;

        if (node.lockState === 'FREE') {
            node.lockState = 'LOCKED';
            node.lockedBy = robotId;
            console.log(`[Dispatcher] Node ${nodeId} LOCKED by ${robotId}`);
            return true;
        }

        if (node.lockedBy === robotId) {
            return true; // Already locked by this robot
        }

        return false; // Already locked by someone else
    }

    public releaseLock(robotId: string, nodeId: string) {
        const node = this.findNodeById(nodeId);
        if (node && node.lockedBy === robotId) {
            node.lockState = 'FREE';
            node.lockedBy = undefined;
            console.log(`[Dispatcher] Node ${nodeId} RELEASED by ${robotId}`);
        }
    }

    public isNodeAvailable(nodeId: string, requestingRobotId?: string): boolean {
        const node = this.findNodeById(nodeId);
        if (!node) return false;
        return node.lockState === 'FREE' || node.lockedBy === requestingRobotId;
    }

    private findNodeById(id: string): GridNode | null {
        for (const row of this.map.nodes) {
            for (const node of row) {
                if (node.id === id) return node;
            }
        }
        return null;
    }
}
