document.addEventListener('DOMContentLoaded', () => {
    const board = document.getElementById('kanban-board');
    const assigneeFilter = document.getElementById('f-assignee');
    const priorityFilter = document.getElementById('f-priority');
    const dueFilter = document.getElementById('f-due');
    
    const editModal = document.getElementById('task-modal');
    const createModal = document.getElementById('create-task-modal');
    let currentTaskId = null;

    let serverTasks = [];
    let serverStatuses = [];
    let serverUsers = [
        { id: 1, name: "Иван Петров" },
        { id: 2, name: "Мария Соколова" }
    ];

    function showToast(message, type = 'success') {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `alert alert--${type}`;
        toast.style.marginBottom = '10px';
        toast.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
        toast.textContent = message;
        
        container.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }

    async function loadData() {
        try {
            const response = await fetch('http://localhost:8000/api/tasks.php?project_id=1', {
                method: 'GET',
                credentials: 'include' 
            });
            if (!response.ok) throw new Error('Ошибка сети');
            
            const data = await response.json();
            serverTasks = data.tasks;
            
            serverStatuses = [
                { id: 1, name: "Бэклог", is_final: 0 },
                { id: 2, name: "В работе", is_final: 0 },
                { id: 3, name: "На проверке", is_final: 0 },
                { id: 4, name: "Готово", is_final: 1 }
            ];

            if (assigneeFilter && assigneeFilter.options.length <= 1) {
                serverUsers.forEach(user => {
                    const opt = document.createElement('option');
                    opt.value = user.id;
                    opt.textContent = user.name;
                    assigneeFilter.appendChild(opt);
                });
            }

            renderBoard();
        } catch (error) {
            console.error('Ошибка загрузки:', error);
            if (board) {
                board.innerHTML = `<div class="alert alert--error">Не удалось загрузить задачи. Проверьте, запущен ли сервер.</div>`;
            }
        }
    }

    function renderBoard() {
        if(!board) return;
        board.innerHTML = '';
        
        const selectedAssignee = assigneeFilter ? assigneeFilter.value : '';
        const selectedPriority = priorityFilter ? priorityFilter.value : '';
        const selectedDue = dueFilter ? dueFilter.value : '';

        serverStatuses.forEach(status => {
            const col = document.createElement('section');
            col.className = 'col';
            col.dataset.statusId = status.id;

            let tasksInCol = serverTasks.filter(t => t.status_id === status.id);
            
            if (selectedAssignee) tasksInCol = tasksInCol.filter(t => t.assignee_id === parseInt(selectedAssignee));
            if (selectedPriority) tasksInCol = tasksInCol.filter(t => t.priority === selectedPriority);
            
            if (selectedDue === 'overdue') {
                const today = new Date().toISOString().split('T')[0];
                tasksInCol = tasksInCol.filter(t => t.due_date && t.due_date < today && status.is_final === 0);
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
                const card = document.createElement('article');
                card.className = `task-card`;
                card.dataset.taskId = task.id;
                
                card.innerHTML = `
                    <div class="task-card__top">
                        <span class="badge badge--${task.priority === 'high' ? 'warning' : 'muted'}">${task.priority}</span>
                    </div>
                    <h3 class="task-card__title" style="cursor: pointer;">${task.title}</h3>
                    <div class="task-card__foot">
                        ${task.assignee_name ? `<span class="avatar" title="${task.assignee_name}">${task.assignee_name[0]}</span>` : ''}
                        ${task.due_date ? `<span class="small muted">${task.due_date}</span>` : ''}
                    </div>
                `;

                card.querySelector('.task-card__title').addEventListener('click', () => openEditModal(task));
                colBody.appendChild(card);
            });

            board.appendChild(col);
        });

        initDragAndDrop();
        updateProgress();
    }

    function updateProgress() {
        const totalTasks = serverTasks.length;
        const bar = document.getElementById('project-progress-bar');
        const text = document.getElementById('project-progress-text');

        if (!bar || !text) return;
        if (totalTasks === 0) {
            bar.style.width = '0%'; text.textContent = '0%'; return;
        }

        const completedTasks = serverTasks.filter(task => task.status_id === 4).length; 
        const percentage = Math.round((completedTasks / totalTasks) * 100);
        
        bar.style.width = `${percentage}%`;
        text.textContent = `${percentage}%`;
        
        if (percentage === 100) bar.classList.add('progress__bar--done');
        else bar.classList.remove('progress__bar--done');
    }

    function initDragAndDrop() {
        const containers = document.querySelectorAll('.col__body');
        containers.forEach(container => {
            new Sortable(container, {
                group: 'kanban',
                animation: 150,
                ghostClass: 'task-card--ghost',
                onEnd: async function (evt) {
                    const taskId = parseInt(evt.item.dataset.taskId);
                    const newStatusId = parseInt(evt.to.dataset.statusId);
                    
                    try {
                        const response = await fetch('http://localhost:8000/api/move_task.php', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            credentials: 'include',
                            body: JSON.stringify({ task_id: taskId, status_id: newStatusId, position: evt.newIndex + 1 })
                        });

                        const result = await response.json();

                        if (!response.ok) {
                            alert(result.error);
                            evt.from.insertBefore(evt.item, evt.from.children[evt.oldIndex]);
                        } else {
                            await loadData();
                            showToast('Задача перемещена');
                        }
                    } catch (error) {
                        showToast('Ошибка при перемещении', 'error');
                        evt.from.insertBefore(evt.item, evt.from.children[evt.oldIndex]);
                    }
                }
            });
        });
    }

    function openEditModal(task) {
        if(!editModal) return;
        currentTaskId = task.id;
        document.getElementById('modal-title').textContent = task.title;
        document.getElementById('modal-task-id').textContent = task.id;
        document.getElementById('modal-desc').value = task.description || '';
        document.getElementById('modal-priority').value = task.priority;
        editModal.classList.add('is-open');
    }

    function closeEditModal() {
        if(editModal) editModal.classList.remove('is-open');
        currentTaskId = null;
    }

    if (document.getElementById('modal-close')) document.getElementById('modal-close').addEventListener('click', closeEditModal);
    if (document.getElementById('modal-cancel')) document.getElementById('modal-cancel').addEventListener('click', closeEditModal);
    
    if (document.getElementById('modal-save')) {
        document.getElementById('modal-save').addEventListener('click', async () => {
            if (!currentTaskId) return;

            const taskData = {
                task_id: currentTaskId,
                title: document.getElementById('modal-title').textContent,
                description: document.getElementById('modal-desc').value,
                priority: document.getElementById('modal-priority').value
            };

            try {
                const response = await fetch('http://localhost:8000/api/update_task.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify(taskData)
                });

                const result = await response.json();

                if (response.ok) {
                    showToast('Изменения сохранены');
                    closeEditModal();
                    await loadData();
                } else {
                    showToast(result.error || 'Ошибка сохранения', 'error');
                }
            } catch (error) {
                showToast('Ошибка сети', 'error');
            }
        });
    }

    const btnOpenCreate = document.getElementById('btn-open-create-task');
    if (btnOpenCreate && createModal) {
        btnOpenCreate.addEventListener('click', () => {
            document.getElementById('new-task-title').value = '';
            document.getElementById('new-task-desc').value = '';
            document.getElementById('new-task-assignee').value = '';
            document.getElementById('new-task-priority').value = 'medium';
            document.getElementById('new-task-due').value = '';
            createModal.classList.add('is-open');
        });
    }

    if (document.getElementById('create-task-close')) document.getElementById('create-task-close').addEventListener('click', () => createModal.classList.remove('is-open'));
    if (document.getElementById('create-task-cancel')) document.getElementById('create-task-cancel').addEventListener('click', () => createModal.classList.remove('is-open'));

    if (document.getElementById('create-task-save')) {
        document.getElementById('create-task-save').addEventListener('click', async () => {
            const title = document.getElementById('new-task-title').value.trim();
            if (!title) {
                showToast('Введите название задачи', 'error');
                return;
            }

            const taskData = {
                project_id: 1,
                title: title,
                description: document.getElementById('new-task-desc').value,
                assignee_id: document.getElementById('new-task-assignee').value || null,
                priority: document.getElementById('new-task-priority').value,
                due_date: document.getElementById('new-task-due').value || null
            };

            try {
                const response = await fetch('http://localhost:8000/api/tasks.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify(taskData)
                });
                const result = await response.json();
                
                if (response.ok) {
                    createModal.classList.remove('is-open');
                    await loadData(); 
                    showToast('Задача успешно создана');
                } else {
                    showToast(result.error || 'Не удалось создать задачу', 'error');
                }
            } catch (error) {
                showToast('Ошибка сети', 'error');
            }
        });
    }

    if (assigneeFilter) assigneeFilter.addEventListener('change', renderBoard);
    if (priorityFilter) priorityFilter.addEventListener('change', renderBoard);
    if (dueFilter) dueFilter.addEventListener('change', renderBoard);

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            try {
                await fetch('http://localhost:8000/api/logout.php', { method: 'POST', credentials: 'include' });
                window.location.href = 'index.html';
            } catch (err) {
                window.location.href = 'index.html';
            }
        });
    }

    loadData();
});