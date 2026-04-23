import './style.css';
import { App } from './App';
import { MapModel } from './core/MapModel';
import { MapView } from './view/MapView';
import { Dispatcher } from './core/Dispatcher';
import { PathFinder } from './core/PathFinder';
import { RobotAgent } from './core/RobotAgent';
import { RobotView } from './view/RobotView';

async function init() {
    const app = new App();
    await app.init();

    // 1. Setup Core
    const cellSize = 40;
    const map = new MapModel(window.innerWidth, window.innerHeight, cellSize);
    const dispatcher = new Dispatcher(map);
    const pathFinder = new PathFinder(map);

    // 2. Setup View
    const mapView = new MapView(map);
    app.pixiApp.stage.addChild(mapView.view);

    const robots: RobotAgent[] = [];
    const robotView = new RobotView(robots);
    app.pixiApp.stage.addChild(robotView.view);

    // 3. UI State
    let mode: 'IDLE' | 'SELECT_START' | 'SELECT_END' = 'IDLE';
    let tempStart: { x: number, y: number } | null = null;
    let nextColor = 0x00ff00;

    const addBtn = document.getElementById('add-robot-btn') as HTMLButtonElement;
    const clearBtn = document.getElementById('clear-btn') as HTMLButtonElement;
    const modeText = document.getElementById('current-mode')!;
    const countText = document.getElementById('robot-count')!;

    const updateUI = () => {
        countText.innerText = robots.length.toString();
        if (mode === 'IDLE') {
            modeText.innerText = '瀏覽模式';
            modeText.style.color = '#0ea5e9';
            addBtn.classList.remove('active');
            addBtn.innerText = '➕ 添加機器人';
        } else if (mode === 'SELECT_START') {
            modeText.innerText = '請選擇起點...';
            modeText.style.color = '#f43f5e';
            addBtn.classList.add('active');
            addBtn.innerText = '⏹ 取消選取';
        } else {
            modeText.innerText = '請選擇終點...';
            modeText.style.color = '#f43f5e';
        }
    };

    // 4. Interaction logic
    addBtn.onclick = () => {
        if (mode === 'IDLE') {
            mode = 'SELECT_START';
            nextColor = Math.floor(Math.random() * 16777215);
        } else {
            mode = 'IDLE';
            tempStart = null;
        }
        updateUI();
    };

    clearBtn.onclick = () => {
        // Release all locks
        robots.forEach(r => {
            r.state.path.forEach(p => dispatcher.releaseLock(r.state.id, p.nodeId));
        });
        robots.length = 0;
        mode = 'IDLE';
        tempStart = null;
        updateUI();
    };

    app.pixiApp.stage.eventMode = 'static';
    app.pixiApp.stage.on('pointerdown', (event) => {
        const pos = event.global;
        const node = map.getNodeAt(pos.x, pos.y);
        
        if (!node || node.isObstacle) return;

        if (mode === 'SELECT_START') {
            tempStart = { x: node.x, y: node.y };
            mode = 'SELECT_END';
            updateUI();
        } else if (mode === 'SELECT_END' && tempStart) {
            const startNode = map.getNodeAt(tempStart.x, tempStart.y);
            const endNode = node;
            
            if (startNode && endNode) {
                const robotId = `Robot_${robots.length + 1}`;
                const newRobot = new RobotAgent(robotId, tempStart, nextColor, dispatcher);
                const path = pathFinder.findPath(startNode, endNode);
                
                if (path) {
                    newRobot.setPath(path);
                    robots.push(newRobot);
                } else {
                    alert("無法規劃路徑！請檢查障礙物。");
                }
            }
            
            mode = 'IDLE';
            tempStart = null;
            updateUI();
        }
    });

    // 5. Add some default obstacles (Optional)
    for (let i = 5; i < 15; i++) map.setObstacle(15, i, true);
    for (let i = 10; i < 25; i++) map.setObstacle(i, 8, true);

    // 6. Animation Loop
    app.pixiApp.ticker.add((time) => {
        for (const robot of robots) {
            robot.update(time.deltaTime);

            if (robot.needsReplan) {
                const currentNode = map.getNodeAt(robot.state.currentPos.x, robot.state.currentPos.y);
                // We'd need to store the original target. Let's assume the last node in path was target.
                const lastPathNode = robot.state.path[robot.state.path.length - 1];
                if (currentNode && lastPathNode) {
                    const targetNode = map.getNodeAt(lastPathNode.x, lastPathNode.y);
                    const blockedNode = robot.state.path[robot.state.currentIndex];
                    
                    if (targetNode && blockedNode) {
                        const mapNode = map.getNodeAt(blockedNode.x, blockedNode.y);
                        if (mapNode) {
                            mapNode.isObstacle = true;
                            const newPath = pathFinder.findPath(currentNode, targetNode);
                            mapNode.isObstacle = false;
                            if (newPath) robot.setPath(newPath);
                            else robot.needsReplan = false; // Prevent spam
                        }
                    }
                }
            }
        }
        mapView.render();
        robotView.render(tempStart ? { ...tempStart, color: nextColor } : undefined);
    });

    console.log("Interactive Simulation Initialized");
}

init().catch(console.error);
