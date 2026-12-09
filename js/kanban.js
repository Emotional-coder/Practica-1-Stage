document.addEventListener('DOMContentLoaded', () => {
    const board = document.getElementById('kanban-board');
    const assigneeFilter = document.getElementById('f-assignee');
    const modalOverlay = document.getElementById('task-modal');
    let currentTaskId = null;

    // Отрисовка доски
    function renderBoard() {
        board.innerHTML = '';
        const selectedAssignee = assigneeFilter.value;
        MOCK_DATA.statuses.forEach(status => {
            const col = document.createElement('section');
            col.className = 'col';
            col.dataset.statusId = status.id;

            let tasksInCol = MOCK_DATA.tasks.filter(t => t.status_id === status.id);
            if (selectedAssignee) {
                tasksInCol = tasksInCol.filter(t => t.assignee_id === parseInt(selectedAssignee));
            }
            col.innerHTML = `
                <header class="col__head">
                    <h2 class="col__title">${status.name}</h2>
                    <span class="col__count">${tasksInCol.length}</span>
                </header>
                <div class="col__body" data-status-id="${status.id}"></div>
            `;
            const colBody = col.querySelector('.col__body');
            tasksInCol.forEach(task => {
                const assignee = MOCK_DATA.users.find(u => u.id === task.assignee_id);
                
                const isBlocked = task.dependencies.length > 0 && task.dependencies.some(depId => {
                    const depTask = MOCK_DATA.tasks.find(t => t.id === depId);
                    const depStatus = MOCK_DATA.statuses.find(s => s.id === depTask.status_id);
                    return depStatus.is_final === 0; 
                });

                const card = document.createElement('article');
                card.className = `task-card ${isBlocked ? 'task-card--blocked' : ''}`;
                card.dataset.taskId = task.id;
                
                card.innerHTML = `
                    <div class="task-card__top">
                        <span class="badge badge--${task.priority === 'high' ? 'warning' : 'muted'}">${task.priority}</span>
                    </div>
                    <h3 class="task-card__title" style="cursor: pointer;">${task.title}</h3>
                    <div class="task-card__foot">
                        ${assignee ? `<span class="avatar">${assignee.name[0]}</span>` : ''}
                        ${isBlocked ? `<span class="badge badge--blocked">Заблокирована</span>` : ''}
                    </div>
                `;
                card.querySelector('.task-card__title').addEventListener('click', () => openModal(task));
                colBody.appendChild(card);
            });
            board.appendChild(col);
        });

        initDragAndDrop();
        updateProgress(); // Вызов пересчета прогресса при каждой отрисовке
    }
    // Пересчет прогресса проекта
    function updateProgress() {
        const totalTasks = MOCK_DATA.tasks.length;
        const bar = document.getElementById('project-progress-bar');
        const text = document.getElementById('project-progress-text');
        if (!bar || !text) return; // Защита, если элементов нет на странице
        if (totalTasks === 0) {
            bar.style.width = '0%';
            text.textContent = '0%';
            return;
        }
        const completedTasks = MOCK_DATA.tasks.filter(task => {
            const status = MOCK_DATA.statuses.find(s => s.id === task.status_id);
            return status && status.is_final === 1;
        }).length;
        const percentage = Math.round((completedTasks / totalTasks) * 100);
        bar.style.width = `${percentage}%`;
        text.textContent = `${percentage}%`;
        if (percentage === 100) {
            bar.classList.add('progress__bar--done');
        } else {
            bar.classList.remove('progress__bar--done');
        }
    }
    //Drag-and-Drop
    function initDragAndDrop() {
        const containers = document.querySelectorAll('.col__body');
        containers.forEach(container => {
            new Sortable(container, {
                group: 'kanban',
                animation: 150,
                ghostClass: 'task-card--ghost',
                onEnd: function (evt) {
                    const taskId = parseInt(evt.item.dataset.taskId);
                    const newStatusId = parseInt(evt.to.dataset.statusId);
                    const task = MOCK_DATA.tasks.find(t => t.id === taskId);
                    const newStatus = MOCK_DATA.statuses.find(s => s.id === newStatusId);
                    // Проверка блокировки
                    if (newStatus.is_final === 1) {
                        const unfinishedDeps = task.dependencies.filter(depId => {
                            const depTask = MOCK_DATA.tasks.find(t => t.id === depId);
                            return MOCK_DATA.statuses.find(s => s.id === depTask.status_id).is_final === 0;
                        });

                        if (unfinishedDeps.length > 0) {
                            evt.from.insertBefore(evt.item, evt.from.children[evt.oldIndex]);
                            alert("Нельзя завершить задачу. Сначала выполните предшествующие задачи!");
                            return;
                        }
                    }
                    task.status_id = newStatusId;
                    renderBoard(); 
                }
            });
        });
    }
    function initFilters() {
        MOCK_DATA.users.forEach(user => {
            const opt = document.createElement('option');
            opt.value = user.id;
            opt.textContent = user.name;
            assigneeFilter.appendChild(opt);
        });

        assigneeFilter.addEventListener('change', renderBoard);
    }
    function openModal(task) {
        currentTaskId = task.id;
        document.getElementById('modal-title').textContent = task.title;
        document.getElementById('modal-task-id').textContent = task.id;
        document.getElementById('modal-desc').value = task.description || '';
        document.getElementById('modal-priority').value = task.priority;
        modalOverlay.classList.add('is-open');
    }
    function closeModal() {
        modalOverlay.classList.remove('is-open');
        currentTaskId = null;
    }
    document.getElementById('modal-close').addEventListener('click', closeModal);
    document.getElementById('modal-cancel').addEventListener('click', closeModal);
    document.getElementById('modal-save').addEventListener('click', () => {
        if (currentTaskId) {
            const task = MOCK_DATA.tasks.find(t => t.id === currentTaskId);
            task.description = document.getElementById('modal-desc').value;
            task.priority = document.getElementById('modal-priority').value;
            closeModal();
            renderBoard(); 
        }
    });

    initFilters();
    renderBoard();
});