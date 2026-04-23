import type { GridNode, Point } from './types';

export class MapModel {
    public nodes: GridNode[][] = [];
    public width: number;
    public height: number;
    public cellSize: number;

    constructor(width: number, height: number, cellSize: number) {
        this.width = width;
        this.height = height;
        this.cellSize = cellSize;
        this.initializeGrid();
    }

    private initializeGrid() {
        const cols = Math.floor(this.width / this.cellSize);
        const rows = Math.floor(this.height / this.cellSize);

        for (let y = 0; y < rows; y++) {
            this.nodes[y] = [];
            for (let x = 0; x < cols; x++) {
                this.nodes[y][x] = {
                    id: `${x},${y}`,
                    x: x * this.cellSize + this.cellSize / 2,
                    y: y * this.cellSize + this.cellSize / 2,
                    isObstacle: false,
                    lockState: 'FREE',
                };
            }
        }
    }

    public getNodeAt(x: number, y: number): GridNode | null {
        const col = Math.floor(x / this.cellSize);
        const row = Math.floor(y / this.cellSize);
        if (this.nodes[row] && this.nodes[row][col]) {
            return this.nodes[row][col];
        }
        return null;
    }

    public getNeighbors(node: GridNode): GridNode[] {
        const col = Math.floor(node.x / this.cellSize);
        const row = Math.floor(node.y / this.cellSize);
        const neighbors: GridNode[] = [];

        const directions = [
            { dx: 0, dy: -1 }, // Up
            { dx: 0, dy: 1 },  // Down
            { dx: -1, dy: 0 }, // Left
            { dx: 1, dy: 0 },  // Right
        ];

        for (const dir of directions) {
            const r = row + dir.dy;
            const c = col + dir.dx;
            if (this.nodes[r] && this.nodes[r][c] && !this.nodes[r][c].isObstacle) {
                neighbors.push(this.nodes[r][c]);
            }
        }

        return neighbors;
    }

    public setObstacle(col: number, row: number, isObstacle: boolean) {
        if (this.nodes[row] && this.nodes[row][col]) {
            this.nodes[row][col].isObstacle = isObstacle;
        }
    }
}
