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
    let mode: 'IDLE' | 'SELECT_START' | 'SELECT_END' | 'EDIT_OBSTACLES' = 'IDLE';
    let tempStart: { x: number, y: number } | null = null;
    let nextColor = 0x00ff00;
    let isPainting = false;
    let paintMode: 'ADD' | 'REMOVE' = 'ADD';
    let selectedRobotId: string | null = null;

    const addBtn = document.getElementById('add-robot-btn') as HTMLButtonElement;
    const clearBtn = document.getElementById('clear-btn') as HTMLButtonElement;
    const playPauseBtn = document.getElementById('play-pause-btn') as HTMLButtonElement;
    const resetPosBtn = document.getElementById('reset-pos-btn') as HTMLButtonElement;
    const editBtn = document.getElementById('edit-map-btn') as HTMLButtonElement;
    const modeText = document.getElementById('current-mode')!;
    const countText = document.getElementById('robot-count')!;
    const robotList = document.getElementById('robot-list')!;

    let isSimulating = false;
    const tasksExpandedState = new Map<string, boolean>();

    const updateRobotSidebar = () => {
        // 先紀錄目前的開闔狀態
        const detailsElements = robotList.querySelectorAll('details');
        detailsElements.forEach(det => {
            const id = det.getAttribute('data-robot-id');
            if (id) tasksExpandedState.set(id, det.open);
        });

        robotList.innerHTML = '';
        
        // 依 ID 排序顯示
        const sortedRobots = [...robots].sort((a, b) => a.state.id.localeCompare(b.state.id));

        sortedRobots.forEach(robot => {
            const { id, color, status, priority, taskQueue, targetPos, currentPos } = robot.state;
            const currentSpeed = (robot as any).currentSpeed;
            const isSelected = id === selectedRobotId;
            const isExpanded = tasksExpandedState.get(id) ?? false;

            // 1. 建立任務清單 HTML
            let activeTaskHtml = '';
            let pendingTasksHtml = '';
            
            if (status !== 'ARRIVED' && status !== 'IDLE') {
                const start = { x: Math.floor(currentPos.x / 40), y: Math.floor(currentPos.y / 40) };
                const end = { x: Math.floor(targetPos.x / 40), y: Math.floor(targetPos.y / 40) };
                activeTaskHtml = `<div class="task-item active">📍 (${start.x}, ${start.y}) → (${end.x}, ${end.y})</div>`;
            }

            let prevPoint = targetPos;
            taskQueue.forEach((task, index) => {
                const start = { x: Math.floor(prevPoint.x / 40), y: Math.floor(prevPoint.y / 40) };
                const end = { x: Math.floor(task.x / 40), y: Math.floor(task.y / 40) };
                pendingTasksHtml += `<div class="task-item">待辦 ${index + 1}: (${start.x}, ${start.y}) → (${end.x}, ${end.y})</div>`;
                prevPoint = task;
            });

            const card = document.createElement('div');
            card.className = `robot-card ${isSelected ? 'selected' : ''}`;
            card.onclick = (e) => {
                e.stopPropagation();
                selectedRobotId = id;
                updateUI();
            };

            card.innerHTML = `
                <div class="robot-header">
                    <div class="robot-color" style="background-color: #${color.toString(16).padStart(6, '0')}"></div>
                    <div class="robot-id">${id}</div>
                    <span class="status-badge status-${status}">${status}</span>
                </div>
                <div class="robot-stats">
                    <span>優先級: ${priority}</span>
                    <span>速度: ${currentSpeed.toFixed(1)} px/f</span>
                </div>
                <div class="task-list">
                    <div style="font-size: 0.7rem; color: #64748b; margin-bottom: 4px; font-weight: 700;">任務清單:</div>
                    ${activeTaskHtml || '<div style="font-size: 0.7rem; color: #475569;">無進行中任務</div>'}
                    
                    ${taskQueue.length > 0 ? `
                        <details data-robot-id="${id}" ${isExpanded ? 'open' : ''}>
                            <summary style="font-size: 0.7rem; color: #00e5ff; cursor: pointer; user-select: none;" onclick="event.stopPropagation()">
                                更多待辦任務 (${taskQueue.length})
                            </summary>
                            <div style="margin-top: 5px;">
                                ${pendingTasksHtml}
                            </div>
                        </details>
                    ` : ''}
                </div>
            `;

            // 為 details 綁定切換事件，即時更新 Map
            const det = card.querySelector('details');
            if (det) {
                det.ontoggle = () => {
                    tasksExpandedState.set(id, det.open);
                };
            }

            robotList.appendChild(card);
        });
    };

    const updateUI = () => {
        countText.innerText = robots.length.toString();
        updateRobotSidebar();
        
        if (isSimulating) {
            playPauseBtn.innerText = '⏸ 暫停模擬';
            playPauseBtn.classList.add('paused');
        } else {
            playPauseBtn.innerText = '▶ 播放模擬';
            playPauseBtn.classList.remove('paused');
        }

        editBtn.classList.toggle('active', mode === 'EDIT_OBSTACLES');

        if (mode === 'IDLE') {
            if (selectedRobotId) {
                modeText.innerText = `已選取 ${selectedRobotId} - 點擊地圖增加任務`;
                modeText.style.color = '#f59e0b';
            } else {
                modeText.innerText = isSimulating ? '模擬運行中' : '瀏覽模式 (暫停)';
                modeText.style.color = isSimulating ? '#22c55e' : '#0ea5e9';
            }
            addBtn.classList.remove('active');
            addBtn.innerText = '➕ 添加機器人';
        } else if (mode === 'SELECT_START') {
            modeText.innerText = '請選擇起點...';
            modeText.style.color = '#f43f5e';
            addBtn.classList.add('active');
            addBtn.innerText = '⏹ 取消選取';
        } else if (mode === 'SELECT_END') {
            modeText.innerText = '請選擇終點...';
            modeText.style.color = '#f43f5e';
        } else if (mode === 'EDIT_OBSTACLES') {
            modeText.innerText = '編輯地圖中 (拖曳繪製)';
            modeText.style.color = '#6366f1';
        }
    };

    // 4. Interaction logic
    playPauseBtn.onclick = () => {
        isSimulating = !isSimulating;
        updateUI();
    };

    resetPosBtn.onclick = () => {
        isSimulating = false;
        robots.forEach(r => {
            // 釋放所有鎖定
            r.state.path.forEach(p => dispatcher.releaseLock(r.state.id, p.nodeId));
            r.resetToInitial();
            
            // 立即重新計算路徑以供預覽
            if (r.state.status === 'IDLE' || r.state.status === 'MOVING' || r.state.status === 'WAITING') {
                const startNode = map.getNodeAt(r.state.currentPos.x, r.state.currentPos.y);
                const endNode = map.getNodeAt(r.state.targetPos.x, r.state.targetPos.y);
                if (startNode && endNode) {
                    const path = pathFinder.findPath(startNode, endNode);
                    if (path) r.setPath(path);
                }
            }
        });
        selectedRobotId = null;
        updateUI();
    };

    editBtn.onclick = () => {
        mode = mode === 'EDIT_OBSTACLES' ? 'IDLE' : 'EDIT_OBSTACLES';
        selectedRobotId = null;
        updateUI();
    };

    addBtn.onclick = () => {
        if (mode === 'IDLE' || mode === 'EDIT_OBSTACLES') {
            mode = 'SELECT_START';
            selectedRobotId = null;
            nextColor = Math.floor(Math.random() * 16777215);
        } else {
            mode = 'IDLE';
            tempStart = null;
        }
        updateUI();
    };

    clearBtn.onclick = () => {
        robots.forEach(r => {
            r.state.path.forEach(p => dispatcher.releaseLock(r.state.id, p.nodeId));
        });
        robots.length = 0;
        isSimulating = false;
        mode = 'IDLE';
        tempStart = null;
        selectedRobotId = null;
        updateUI();
    };

    app.pixiApp.stage.eventMode = 'static';
    
    app.pixiApp.stage.on('pointerdown', (event) => {
        const pos = event.global;
        const node = map.getNodeAt(pos.x, pos.y);
        
        if (!node) return;

        // 1. 編輯模式優先
        if (mode === 'EDIT_OBSTACLES') {
            isPainting = true;
            paintMode = node.isObstacle ? 'REMOVE' : 'ADD';
            node.isObstacle = paintMode === 'ADD';
            return;
        }

        // 2. 檢查是否點擊到現有機器人
        if (mode === 'IDLE') {
            const clickedRobot = robots.find(r => {
                const dist = Math.sqrt(
                    Math.pow(r.state.currentPos.x - pos.x, 2) + 
                    Math.pow(r.state.currentPos.y - pos.y, 2)
                );
                return dist < 20; // 點擊判定半徑
            });

            if (clickedRobot) {
                selectedRobotId = clickedRobot.state.id;
                updateUI();
                return;
            } else if (selectedRobotId) {
                // 如果已經選取了機器人，且點擊的是地圖空白處 -> 指派任務
                const robot = robots.find(r => r.state.id === selectedRobotId);
                if (robot && !node.isObstacle) {
                    robot.addTask({ x: node.x, y: node.y });
                    console.log(`[Task] Added task to ${selectedRobotId} at (${node.x}, ${node.y})`);
                    updateUI();
                    return;
                }
                selectedRobotId = null; // 點擊空地則取消選取
                updateUI();
            }
        }

        if (node.isObstacle) return;

        if (mode === 'SELECT_START') {
            tempStart = { x: node.x, y: node.y };
            mode = 'SELECT_END';
            updateUI();
        } else if (mode === 'SELECT_END' && tempStart) {
            const startNode = map.getNodeAt(tempStart.x, tempStart.y);
            const endNode = node;
            
            if (startNode && endNode) {
                const priority = Math.floor(Math.random() * 10) + 1; // 1 ~ 10
                const robotId = `R${robots.length + 1}(P${priority})`;
                const newRobot = new RobotAgent(robotId, tempStart, nextColor, dispatcher, priority);
                const path = pathFinder.findPath(startNode, endNode);
                
                if (path) {
                    newRobot.setPath(path);
                    robots.push(newRobot);
                    console.log(`[System] Created ${robotId} with priority ${priority}`);
                } else {
                    alert("無法規劃路徑！");
                }
            }
            
            mode = 'IDLE';
            tempStart = null;
            updateUI();
        }
    });

    app.pixiApp.stage.on('pointermove', (event) => {
        if (!isPainting || mode !== 'EDIT_OBSTACLES') return;
        const pos = event.global;
        const node = map.getNodeAt(pos.x, pos.y);
        if (node) {
            node.isObstacle = paintMode === 'ADD';
        }
    });

    app.pixiApp.stage.on('pointerup', () => {
        isPainting = false;
    });

    app.pixiApp.stage.on('pointerupoutside', () => {
        isPainting = false;
    });

    // 5. Add some default obstacles
    for (let i = 5; i < 15; i++) map.setObstacle(15, i, true);
    for (let i = 10; i < 25; i++) map.setObstacle(i, 8, true);

    // 5. Animation loop
    let frameCount = 0;
    app.pixiApp.ticker.add((time) => {
        if (isSimulating) {
            // 關鍵：依優先級排序 (從大到小)，讓優先級高的先申請資源
            robots.sort((a, b) => b.state.priority - a.state.priority);

            for (const robot of robots) {
                robot.update(time.deltaTime);

                if (robot.needsReplan) {
                    const currentNode = map.getNodeAt(robot.state.currentPos.x, robot.state.currentPos.y);
                    const targetNode = map.getNodeAt(robot.state.targetPos.x, robot.state.targetPos.y);
                    
                    if (currentNode && targetNode) {
                        // 如果是正在移動中被擋住 (避障重算)
                        if (robot.state.status === 'WAITING' || robot.state.status === 'MOVING') {
                            const blockedNode = robot.state.path[robot.state.currentIndex];
                            if (blockedNode) {
                                const mapNode = map.getNodeAt(blockedNode.x, blockedNode.y);
                                if (mapNode) {
                                    mapNode.isObstacle = true;
                                    const newPath = pathFinder.findPath(currentNode, targetNode);
                                    mapNode.isObstacle = false;
                                    if (newPath) {
                                        robot.setPath(newPath);
                                    } else {
                                        robot.incrementWaitCount();
                                        robot.needsReplan = false;
                                    }
                                }
                            }
                        } else {
                            // 否則就是新任務重算 (IDLE 狀態)
                            const newPath = pathFinder.findPath(currentNode, targetNode);
                            if (newPath) {
                                robot.setPath(newPath);
                            } else {
                                // 可能目標點被暫時擋住，稍後再試
                                robot.incrementWaitCount();
                                robot.needsReplan = false;
                            }
                        }
                    }
                }
            }
        }
        mapView.render();
        robotView.render(
            tempStart ? { ...tempStart, color: nextColor } : undefined,
            selectedRobotId
        );

        // 每 10 幀更新一次側邊欄，減輕瀏覽器負擔並修復 UI 互動問題 (例如 details 摺疊)
        frameCount++;
        if (frameCount % 10 === 0) {
            updateRobotSidebar();
        }
    });

    console.log("Interactive Simulation Initialized");
}

init().catch(console.error);
