import { Application } from 'pixi.js';

export class App {
    public pixiApp!: Application;

    public async init() {
        this.pixiApp = new Application();
        await this.pixiApp.init({
            resizeTo: document.querySelector('.map-area') as HTMLElement,
            backgroundColor: 0x1e293b,
            antialias: true,
            resolution: window.devicePixelRatio || 1,
            autoDensity: true,
        });

        const appElement = document.getElementById('app');
        if (appElement) {
            appElement.appendChild(this.pixiApp.canvas);
        } else {
            document.body.appendChild(this.pixiApp.canvas);
        }
    }
}
