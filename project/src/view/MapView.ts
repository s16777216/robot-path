import { Container, Graphics } from 'pixi.js';
import { MapModel } from '../core/MapModel';

export class MapView {
    private container: Container;
    private map: MapModel;
    private graphics: Graphics;

    constructor(map: MapModel) {
        this.map = map;
        this.container = new Container();
        this.graphics = new Graphics();
        this.container.addChild(this.graphics);
    }

    public get view() {
        return this.container;
    }

    public render() {
        this.graphics.clear();
        
        for (const row of this.map.nodes) {
            for (const node of row) {
                const x = node.x - this.map.cellSize / 2;
                const y = node.y - this.map.cellSize / 2;

                if (node.isObstacle) {
                    this.graphics.rect(x, y, this.map.cellSize, this.map.cellSize).fill(0x555555);
                } else if (node.lockState === 'LOCKED') {
                    // 顯示鎖定區域
                    this.graphics.rect(x, y, this.map.cellSize, this.map.cellSize).fill({ color: 0xff0000, alpha: 0.2 });
                } else {
                    // 一般格子：加上幾乎透明的填充以捕捉點擊事件
                    this.graphics.rect(x, y, this.map.cellSize, this.map.cellSize)
                        .fill({ color: 0x000000, alpha: 0.01 }) 
                        .stroke({ color: 0x333333, width: 1 });
                }
            }
        }
    }
}
