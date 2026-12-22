document.addEventListener('DOMContentLoaded', () => {
    const board = document.getElementById('kanban-board');
    const loader = document.getElementById('board-loader');

    const projectNameEl = document.getElementById('project-name');
    const projectNameBreadcrumb = document.getElementById('project-name-breadcrumb');

    const assigneeFilter = document.getElementById('f-assignee');
    const priorityFilter = document.getElementById('f-priority');
    const dueFilter = document.getElementById('f-due');

    const editModal = document.getElementById('task-modal');
    const createModal = document.getElementById('create-task-modal');
    const createAssigneeSelect = document.getElementById('new-task-assignee');

    const depsListEl = document.getElementById('modal-deps-list');
    const depSelectEl = document.getElementById('modal-dep-select');
    const btnAddDep = document.getElementById('btn-add-dep');

    const checklistListEl = document.getElementById('modal-checklist-list');
    const checklistCountEl = document.getElementById('modal-checklist-count');
    const newChecklistInput = document.getElementById('new-checklist-text');
    const btnAddChecklist = document.getElementById('btn-add-checklist');

    const timeListEl = document.getElementById('modal-time-list');
    const timeTotalEl = document.getElementById('modal-time-total');
    const newTimeMinutes = document.getElementById('new-time-minutes');
    const newTimeComment = document.getElementById('new-time-comment');
    const btnAddTime = document.getElementById('btn-add-time');

    const commentsListEl = document.getElementById('modal-comments-list');
    const commentsCountEl = document.getElementById('modal-comments-count');
    const newCommentInput = document.getElementById('new-comment-body');
    const btnAddComment = document.getElementById('btn-add-comment');

    const historyListEl = document.getElementById('modal-history-list');

    let currentTaskId = null;
    let currentProjectId = null;

    let serverTasks = [];
    let serverStatuses = [];
    let serverUsers = [];

    function escapeHTML(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;')
            .replaceAll("'", '&#039;');
    }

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

    function handleAuth(response) {
        if (response.status === 401) {
            window.location.href = 'index.html';
            return false;
        }
        return true;
    }

    async function apiGet(url) {
        const response = await fetch(url, { method: 'GET', credentials: 'include' });
        if (!handleAuth(response)) return null;
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Ошибка API');
        return data;
    }

    async function apiSend(url, method, payload) {
        const response = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload)
        });
        if (!handleAuth(response)) return null;
        const data = await response.json().catch(() => ({}));
        return { response, data };
    }

    function getProjectIdFromUrlOrStorage() {
        const params = new URLSearchParams(window.location.search);
        const pid = parseInt(params.get('project_id') || '', 10);
        if (!Number.isNaN(pid) && pid > 0) {
            localStorage.setItem('currentProjectId', String(pid));
            return pid;
        }
        const saved = parseInt(localStorage.getItem('currentProjectId') || '', 10);
        if (!Number.isNaN(saved) && saved > 0) return saved;
        return null;
    }

    async function resolveProjectId() {
        let pid = getProjectIdFromUrlOrStorage();
        if (pid) return pid;

        const data = await apiGet('/api/projects.php');
        const projects = data.projects || [];
        if (projects.length > 0) {
            pid = parseInt(projects[0].id, 10);
            localStorage.setItem('currentProjectId', String(pid));
            return pid;
        }
        return null;
    }

    async function loadData() {
        if (loader) loader.style.display = 'grid';
        if (board) board.style.display = 'none';

        try {
            currentProjectId = await resolveProjectId();
            if (!currentProjectId) throw new Error('Нет доступных проектов');

            const [projectsData, statusData, membersData, tasksData] = await Promise.all([
                apiGet('/api/projects.php'),
                apiGet(`/api/statuses.php?project_id=${currentProjectId}`),
                apiGet(`/api/members.php?project_id=${currentProjectId}`),
                apiGet(`/api/tasks.php?project_id=${currentProjectId}`)
            ]);

            serverStatuses = statusData.statuses || [];
            serverUsers = membersData.members || [];
            serverTasks = tasksData.tasks || [];

            const projects = projectsData.projects || [];
            const currentProject = projects.find(p => Number(p.id) === Number(currentProjectId));
            const projectName = currentProject
                ? currentProject.name
                : ((serverTasks[0] && serverTasks[0].project_name) || `Проект #${currentProjectId}`);

            if (projectNameEl) projectNameEl.textContent = projectName;
            if (projectNameBreadcrumb) projectNameBreadcrumb.textContent = projectName;

            if (assigneeFilter) {
                const currentVal = assigneeFilter.value;
                assigneeFilter.innerHTML = '<option value="">Все</option>';
                serverUsers.forEach(user => {
                    const opt = document.createElement('option');
                    opt.value = user.id;
                    opt.textContent = user.name;
                    assigneeFilter.appendChild(opt);
                });
                if (currentVal) assigneeFilter.value = currentVal;
            }

            if (createAssigneeSelect) {
                createAssigneeSelect.innerHTML = '<option value="">Без исполнителя</option>';
                serverUsers.forEach(user => {
                    const opt = document.createElement('option');
                    opt.value = user.id;
                    opt.textContent = user.name;
                    createAssigneeSelect.appendChild(opt);
                });
            }

            renderBoard();
        } catch (error) {
            console.error(error);
            if (board) {
                board.style.display = 'block';
                board.innerHTML = `<div class="alert alert--error">Не удалось загрузить задачи: ${escapeHTML(error.message)}</div>`;
            }
        } finally {
            if (loader) loader.style.display = 'none';
            if (board) board.style.display = 'grid';
        }
    }

    function renderBoard() {
        if (!board) return;
        board.innerHTML = '';

        const selectedAssignee = assigneeFilter ? assigneeFilter.value : '';
        const selectedPriority = priorityFilter ? priorityFilter.value : '';
        const selectedDue = dueFilter ? dueFilter.value : '';

        serverStatuses.forEach(status => {
            const col = document.createElement('section');
            col.className = 'col';
            col.dataset.statusId = status.id;

            let tasksInCol = serverTasks.filter(t => Number(t.status_id) === Number(status.id));

            if (selectedAssignee) {
                tasksInCol = tasksInCol.filter(t => t.assignee_id !== null && Number(t.assignee_id) === Number(selectedAssignee));
            }
            if (selectedPriority) {
                tasksInCol = tasksInCol.filter(t => t.priority === selectedPriority);
            }
            if (selectedDue === 'overdue') {
                const today = new Date().toISOString().split('T')[0];
                tasksInCol = tasksInCol.filter(t => t.due_date && t.due_date < today && Number(status.is_final) === 0);
            }

            tasksInCol.sort((a, b) => {
                const pa = Number(a.position || 0);
                const pb = Number(b.position || 0);
                if (pa !== pb) return pa - pb;
                return Number(a.id) - Number(b.id);
            });

            col.innerHTML = `
                <header class="col__head">
                    <h2 class="col__title">${escapeHTML(status.name)}</h2>
                    <span class="col__count">${tasksInCol.length}</span>
                </header>
                <div class="col__body" data-status-id="${status.id}"></div>
            `;

            const colBody = col.querySelector('.col__body');

            tasksInCol.forEach(task => {
                const isBlocked = !!task.is_blocked || (task.dependencies || []).some(d => Number(d.is_final) === 0);
                const isOverdue = task.due_date && task.due_date < new Date().toISOString().split('T')[0] && Number(status.is_final) === 0;

                const card = document.createElement('article');
                card.className = `task-card ${isBlocked ? 'task-card--blocked' : ''} ${isOverdue ? 'task-card--overdue' : ''}`;
                card.dataset.taskId = task.id;

                card.innerHTML = `
                    <div class="task-card__top">
                        <span class="badge badge--${task.priority === 'high' ? 'warning' : 'muted'}">${escapeHTML(task.priority)}</span>
                    </div>
                    <h3 class="task-card__title" style="cursor:pointer;">${escapeHTML(task.title)}</h3>
                    <div class="task-card__foot">
                        ${task.assignee_name ? `<span class="avatar" title="${escapeHTML(task.assignee_name)}">${escapeHTML(task.assignee_name[0])}</span>` : ''}
                        ${isBlocked ? `<span class="badge badge--blocked">Заблокирована</span>` : ''}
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
            bar.style.width = '0%';
            text.textContent = '0%';
            return;
        }

        const completedTasks = serverTasks.filter(task => Number(task.is_final) === 1).length;
        const percentage = Math.round((completedTasks / totalTasks) * 100);

        bar.style.width = `${percentage}%`;
        text.textContent = `${percentage}%`;
        bar.classList.toggle('progress__bar--done', percentage === 100);
    }

    function initDragAndDrop() {
        const containers = document.querySelectorAll('.col__body');
        containers.forEach(container => {
            new Sortable(container, {
                group: 'kanban',
                animation: 150,
                ghostClass: 'task-card--ghost',
                onEnd: async function (evt) {
                    const taskId = parseInt(evt.item.dataset.taskId, 10);
                    const newStatusId = parseInt(evt.to.dataset.statusId, 10);

                    try {
                        const res = await apiSend('/api/move_task.php', 'POST', {
                            task_id: taskId,
                            status_id: newStatusId,
                            position: evt.newIndex + 1
                        });

                        if (!res) {
                            // 401 — редирект уже выполнен внутри apiSend
                            renderBoard();
                            return;
                        }

                        if (!res.response.ok) {
                            showToast(res.data.error || 'Не удалось переместить задачу', 'error');
                            renderBoard();
                            return;
                        }

                        await loadData();
                        showToast('Задача перемещена');
                    } catch (error) {
                        console.error(error);
                        showToast('Ошибка сети. Состояние доски восстановлено.', 'error');
                        renderBoard();
                    }
                }
            });
        });
    }

    async function openEditModal(task) {
        if (!editModal) return;
        currentTaskId = task.id;

        document.getElementById('modal-title').textContent = task.title;
        document.getElementById('modal-task-id').textContent = task.id;
        document.getElementById('modal-desc').value = task.description || '';
        document.getElementById('modal-priority').value = task.priority || 'medium';

        editModal.classList.add('is-open');

        renderDependencies(task);
        await Promise.all([
            loadChecklists(task.id),
            loadComments(task.id),
            loadTime(task.id),
            loadHistory(task.id)
        ]);
    }

    function closeEditModal() {
        if (editModal) editModal.classList.remove('is-open');
        currentTaskId = null;
    }

    function renderDependencies(task) {
        if (!depsListEl || !depSelectEl) return;
        const deps = task.dependencies || [];
        const depIds = deps.map(d => Number(d.id));

        if (deps.length === 0) {
            depsListEl.innerHTML = '<span class="muted">Зависимостей нет</span>';
        } else {
            depsListEl.innerHTML = deps.map(d => `
                <div class="row" style="justify-content:space-between; margin-bottom:4px;">
                    <span>
                        <span class="badge badge--${Number(d.is_final) === 1 ? 'done' : 'todo'}">${Number(d.is_final) === 1 ? 'Готова' : 'Не готова'}</span>
                        ${escapeHTML(d.title)}
                    </span>
                    <button class="btn btn--ghost btn--sm btn-remove-dep" data-dep-id="${d.id}">✕</button>
                </div>
            `).join('');

            depsListEl.querySelectorAll('.btn-remove-dep').forEach(btn => {
                btn.addEventListener('click', async () => {
                    const depId = parseInt(btn.dataset.depId, 10);
                    const res = await apiSend('/api/delete_dependency.php', 'POST', {
                        task_id: currentTaskId,
                        depends_on_id: depId
                    });
                    if (!res) return;
                    if (res.response.ok) {
                        showToast('Зависимость удалена');
                        await loadData();
                        const updated = serverTasks.find(t => Number(t.id) === Number(currentTaskId));
                        if (updated) renderDependencies(updated);
                        loadHistory(currentTaskId);
                    } else {
                        showToast(res.data.error || 'Ошибка удаления зависимости', 'error');
                    }
                });
            });
        }

        depSelectEl.innerHTML = '<option value="">Выберите задачу...</option>';
        serverTasks
            .filter(t => Number(t.id) !== Number(task.id) && !depIds.includes(Number(t.id)))
            .forEach(t => {
                const opt = document.createElement('option');
                opt.value = t.id;
                opt.textContent = `#${t.id} ${t.title}`;
                depSelectEl.appendChild(opt);
            });
    }

    btnAddDep?.addEventListener('click', async () => {
        const depId = parseInt(depSelectEl.value, 10);
        if (!depId) {
            showToast('Выберите задачу', 'error');
            return;
        }
        const res = await apiSend('/api/add_dependency.php', 'POST', {
            task_id: currentTaskId,
            depends_on_id: depId
        });
        if (!res) return;
        if (res.response.status === 201) {
            showToast('Зависимость добавлена');
            await loadData();
            const updated = serverTasks.find(t => Number(t.id) === Number(currentTaskId));
            if (updated) renderDependencies(updated);
            loadHistory(currentTaskId);
        } else {
            showToast(res.data.error || 'Не удалось добавить зависимость', 'error');
        }
    });

    async function loadChecklists(taskId) {
        if (!checklistListEl) return;
        checklistListEl.innerHTML = '<span class="muted small">Загрузка...</span>';
        try {
            const data = await apiGet(`/api/checklists.php?task_id=${taskId}`);
            const items = data.checklists || [];
            checklistCountEl.textContent = items.length;

            if (items.length === 0) {
                checklistListEl.innerHTML = '<span class="muted small">Пунктов нет</span>';
                return;
            }

            checklistListEl.innerHTML = items.map(item => `
                <label class="check" style="display:flex; align-items:center; gap:8px; margin-bottom:4px;">
                    <input type="checkbox" class="chk-toggle" data-id="${item.id}" ${Number(item.is_done) ? 'checked' : ''}>
                    <span style="${Number(item.is_done) ? 'text-decoration:line-through; color:var(--c-text-muted);' : ''}">${escapeHTML(item.text)}</span>
                </label>
            `).join('');

            checklistListEl.querySelectorAll('.chk-toggle').forEach(cb => {
                cb.addEventListener('change', async () => {
                    const id = parseInt(cb.dataset.id, 10);
                    const res = await apiSend('/api/checklists.php', 'PATCH', {
                        id,
                        is_done: cb.checked
                    });
                    if (res && res.response.ok) {
                        await loadChecklists(taskId);
                    } else if (res) {
                        showToast(res.data.error || 'Ошибка обновления чек-листа', 'error');
                        await loadChecklists(taskId);
                    }
                });
            });
        } catch (e) {
            checklistListEl.innerHTML = `<span class="muted small">${escapeHTML(e.message)}</span>`;
        }
    }

    btnAddChecklist?.addEventListener('click', async () => {
        const text = newChecklistInput.value.trim();
        if (!text || !currentTaskId) return;
        const res = await apiSend('/api/checklists.php', 'POST', {
            task_id: currentTaskId,
            text
        });
        if (!res) return;
        if (res.response.status === 201) {
            newChecklistInput.value = '';
            await loadChecklists(currentTaskId);
        } else {
            showToast(res.data.error || 'Ошибка добавления пункта', 'error');
        }
    });

    async function loadTime(taskId) {
        if (!timeListEl) return;
        timeListEl.innerHTML = '<span class="muted small">Загрузка...</span>';
        try {
            const data = await apiGet(`/api/time.php?task_id=${taskId}`);
            const entries = data.entries || [];
            const total = Number(data.total_minutes || 0);

            const hours = Math.floor(total / 60);
            const mins = total % 60;
            timeTotalEl.textContent = hours > 0 ? `${hours} ч ${mins} мин` : `${mins} мин`;

            if (entries.length === 0) {
                timeListEl.innerHTML = '<span class="muted small">Записей нет</span>';
                return;
            }

            timeListEl.innerHTML = entries.map(e => `
                <div style="background: var(--c-surface-2); padding: 6px 8px; border-radius: 6px; margin-bottom: 4px;">
                    <strong>${escapeHTML(e.user_name || '')}</strong> — ${Number(e.minutes)} мин
                    <span class="muted small">(${escapeHTML(e.spent_on || '')})</span>
                    ${e.comment ? `<div class="muted small">${escapeHTML(e.comment)}</div>` : ''}
                </div>
            `).join('');
        } catch (e) {
            timeListEl.innerHTML = `<span class="muted small">${escapeHTML(e.message)}</span>`;
        }
    }

    btnAddTime?.addEventListener('click', async () => {
        const minutes = parseInt(newTimeMinutes.value, 10);
        const comment = newTimeComment.value.trim();
        if (!currentTaskId || !minutes || minutes <= 0) {
            showToast('Укажите минуты (> 0)', 'error');
            return;
        }

        const res = await apiSend('/api/time.php', 'POST', {
            task_id: currentTaskId,
            minutes,
            comment
        });
        if (!res) return;

        if (res.response.status === 201) {
            newTimeMinutes.value = '';
            newTimeComment.value = '';
            showToast('Трудозатраты добавлены');
            await loadTime(currentTaskId);
            await loadHistory(currentTaskId);
        } else {
            showToast(res.data.error || 'Ошибка добавления трудозатрат', 'error');
        }
    });

    async function loadComments(taskId) {
        if (!commentsListEl) return;
        commentsListEl.innerHTML = '<span class="muted small">Загрузка...</span>';
        try {
            const data = await apiGet(`/api/comments.php?task_id=${taskId}`);
            const comments = data.comments || [];
            commentsCountEl.textContent = comments.length;

            if (comments.length === 0) {
                commentsListEl.innerHTML = '<span class="muted small">Комментариев нет</span>';
                return;
            }

            commentsListEl.innerHTML = comments.map(c => `
                <div style="background: var(--c-surface-2); padding: 8px 10px; border-radius: 6px; margin-bottom: 6px; font-size: 13px;">
                    <div class="row" style="justify-content:space-between; margin-bottom:4px;">
                        <strong>${escapeHTML(c.author_name || 'Пользователь')}</strong>
                        <span class="muted small">${escapeHTML((c.created_at || '').slice(0, 16))}</span>
                    </div>
                    <div>${escapeHTML(c.body)}</div>
                </div>
            `).join('');
        } catch (e) {
            commentsListEl.innerHTML = `<span class="muted small">${escapeHTML(e.message)}</span>`;
        }
    }

    btnAddComment?.addEventListener('click', async () => {
        const body = newCommentInput.value.trim();
        if (!body || !currentTaskId) return;
        const res = await apiSend('/api/comments.php', 'POST', {
            task_id: currentTaskId,
            body
        });
        if (!res) return;
        if (res.response.status === 201) {
            newCommentInput.value = '';
            await loadComments(currentTaskId);
        } else {
            showToast(res.data.error || 'Ошибка добавления комментария', 'error');
        }
    });

    async function loadHistory(taskId) {
        if (!historyListEl) return;
        historyListEl.innerHTML = '<li class="muted small">Загрузка...</li>';
        try {
            const data = await apiGet(`/api/history.php?task_id=${taskId}`);
            const history = data.history || [];
            if (history.length === 0) {
                historyListEl.innerHTML = '<li class="muted small">История пуста</li>';
                return;
            }
            historyListEl.innerHTML = history.map(h => `
                <li>
                    <strong>${escapeHTML((h.created_at || '').slice(0, 16))}</strong> —
                    ${escapeHTML(h.user_name || 'Пользователь')}: ${escapeHTML(h.action)}
                </li>
            `).join('');
        } catch (e) {
            historyListEl.innerHTML = `<li class="muted small">${escapeHTML(e.message)}</li>`;
        }
    }

    document.getElementById('modal-close')?.addEventListener('click', closeEditModal);
    document.getElementById('modal-cancel')?.addEventListener('click', closeEditModal);

    document.getElementById('modal-save')?.addEventListener('click', async () => {
        if (!currentTaskId) return;

        const title = document.getElementById('modal-title').textContent;
        const description = document.getElementById('modal-desc').value;
        const priority = document.getElementById('modal-priority').value;

        const res = await apiSend('/api/update_task.php', 'POST', {
            task_id: currentTaskId,
            title,
            description,
            priority
        });
        if (!res) return;

        if (res.response.ok) {
            closeEditModal();
            showToast('Изменения сохранены');
            await loadData();
        } else {
            showToast(res.data.error || 'Ошибка сохранения', 'error');
        }
    });

    document.getElementById('btn-open-create-task')?.addEventListener('click', () => {
        document.getElementById('new-task-title').value = '';
        document.getElementById('new-task-desc').value = '';
        document.getElementById('new-task-priority').value = 'medium';
        document.getElementById('new-task-due').value = '';
        if (createAssigneeSelect) createAssigneeSelect.value = '';
        createModal.classList.add('is-open');
    });

    document.getElementById('create-task-close')?.addEventListener('click', () => createModal.classList.remove('is-open'));
    document.getElementById('create-task-cancel')?.addEventListener('click', () => createModal.classList.remove('is-open'));

    document.getElementById('create-task-save')?.addEventListener('click', async () => {
        const title = document.getElementById('new-task-title').value.trim();
        if (!title) {
            showToast('Введите название задачи', 'error');
            return;
        }

        const payload = {
            project_id: currentProjectId,
            title,
            description: document.getElementById('new-task-desc').value,
            assignee_id: createAssigneeSelect?.value || null,
            priority: document.getElementById('new-task-priority').value,
            due_date: document.getElementById('new-task-due').value || null
        };

        const res = await apiSend('/api/tasks.php', 'POST', payload);
        if (!res) return;

        if (res.response.ok) {
            createModal.classList.remove('is-open');
            showToast('Задача создана');
            await loadData();
        } else {
            showToast(res.data.error || 'Не удалось создать задачу', 'error');
        }
    });

    if (assigneeFilter) assigneeFilter.addEventListener('change', renderBoard);
    if (priorityFilter) priorityFilter.addEventListener('change', renderBoard);
    if (dueFilter) dueFilter.addEventListener('change', renderBoard);

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            try {
                await fetch('/api/logout.php', { method: 'POST', credentials: 'include' });
            } catch (e) {}
            window.location.href = 'index.html';
        });
    }

    document.getElementById('btn-refresh')?.addEventListener('click', loadData);

    loadData();
});