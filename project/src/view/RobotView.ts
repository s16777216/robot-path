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
            const { currentPos, color, status, path, currentIndex, rotation } = robot.state;

            // Draw path
            if (path.length > 0 && currentIndex < path.length) {
                this.graphics.moveTo(currentPos.x, currentPos.y);
                for (let i = currentIndex; i < path.length; i++) {
                    this.graphics.lineTo(path[i].x, path[i].y);
                }
                this.graphics.stroke({ color: color, width: 2, alpha: 0.3 });
            }

            // Draw robot body (Triangle pointing to rotation)
            const size = 15;
            // Calculate triangle vertices
            const p1 = {
                x: currentPos.x + Math.cos(rotation) * size,
                y: currentPos.y + Math.sin(rotation) * size
            };
            const p2 = {
                x: currentPos.x + Math.cos(rotation + (Math.PI * 2.5) / 3) * size * 0.8,
                y: currentPos.y + Math.sin(rotation + (Math.PI * 2.5) / 3) * size * 0.8
            };
            const p3 = {
                x: currentPos.x + Math.cos(rotation - (Math.PI * 2.5) / 3) * size * 0.8,
                y: currentPos.y + Math.sin(rotation - (Math.PI * 2.5) / 3) * size * 0.8
            };

            this.graphics
                .poly([p1.x, p1.y, p2.x, p2.y, p3.x, p3.y])
                .fill(color)
                .stroke({ color: 0xffffff, width: 2 });
            
            // Draw status indicator
            if (status === 'WAITING') {
                this.graphics.circle(currentPos.x, currentPos.y, 22).stroke({ width: 2, color: 0xffff00, alpha: 0.8 });
            }
        }
    }
}
