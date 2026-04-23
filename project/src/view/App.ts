import { Application } from 'pixi.js';

export class App {
    public pixiApp: Application;

    constructor() {
        this.pixiApp = new Application();
    }

    public async init() {
        await this.pixiApp.init({
            width: window.innerWidth,
            height: window.innerHeight,
            backgroundColor: 0x1e1e1e,
            antialias: true,
            resizeTo: window
        });
        document.body.appendChild(this.pixiApp.canvas);
    }
}
