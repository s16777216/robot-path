import { Container, Graphics } from 'pixi.js';
import { RobotAgent } from '../core/RobotAgent';

export class RobotView {
    private container: Container;
    private robots: RobotAgent[];
    private graphics: Graphics;

    constructor(robots: RobotAgent[]) {
        this.robots = robots;
        this.container = new Container();
        this.graphics = new Graphics();
        this.container.addChild(this.graphics);
    }

    public get view() {
        return this.container;
    }

    public render(previewPoint?: { x: number, y: number, color: number }) {
        this.graphics.clear();

        // Draw preview point if selecting
        if (previewPoint) {
            this.graphics.circle(previewPoint.x, previewPoint.y, 8)
                .fill({ color: previewPoint.color, alpha: 0.5 })
                .stroke({ color: 0xffffff, width: 2 });
        }

        for (const robot of this.robots) {
            const { currentPos, color, status, path, currentIndex } = robot.state;

            // Draw path
            if (path.length > 0 && currentIndex < path.length) {
                this.graphics.moveTo(currentPos.x, currentPos.y);
                for (let i = currentIndex; i < path.length; i++) {
                    this.graphics.lineTo(path[i].x, path[i].y);
                }
                this.graphics.stroke({ color: color, width: 2, alpha: 0.3 });
            }

            // Draw robot body
            this.graphics.circle(currentPos.x, currentPos.y, 12).fill(color).stroke({ color: 0xffffff, width: 1 });
            
            // Draw ID text or indicator
            if (status === 'WAITING') {
                this.graphics.circle(currentPos.x, currentPos.y, 18).stroke({ width: 2, color: 0xffff00, alpha: 0.8 });
            }
        }
    }
}
