document.addEventListener('DOMContentLoaded', () => {
    const projectSelect = document.getElementById('f-project-select');
    const statusSelect = document.getElementById('f-status');
    const tbody = document.getElementById('tasks-tbody');
    let allTasks = [];

    function escapeHTML(str) {
        if (str === null || str === undefined) return '';
        return String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
    }

    async function loadProjects() {
        const res = await fetch('http://localhost:8000/api/projects.php', { credentials: 'include' });
        if (res.status === 401) { window.location.href = 'index.html'; return; }
        const data = await res.json();
        const projects = data.projects || [];

        projectSelect.innerHTML = '';
        projects.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = p.name;
            projectSelect.appendChild(opt);
        });

        const params = new URLSearchParams(window.location.search);
        const saved = localStorage.getItem('currentProjectId');
        const initial = params.get('project_id') || saved || (projects[0] ? projects[0].id : '');

        if (initial) projectSelect.value = String(initial);

        if (projects.length > 0) {
            await loadTasks(projectSelect.value);
        } else {
            tbody.innerHTML = `<tr><td colspan="6" class="muted">Нет доступных проектов</td></tr>`;
        }
    }

    async function loadTasks(projectId) {
        if (!projectId) return;
        localStorage.setItem('currentProjectId', String(projectId));
        tbody.innerHTML = `<tr><td colspan="6" class="muted">Загрузка...</td></tr>`;

        try {
            const res = await fetch(`http://localhost:8000/api/tasks.php?project_id=${projectId}`, { credentials: 'include' });
            if (res.status === 401) { window.location.href = 'index.html'; return; }
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Ошибка');

            allTasks = data.tasks || [];

            // Заполняем фильтр статусов
            const statuses = [...new Map(allTasks.map(t => [t.status_id, t.status_name])).entries()];
            statusSelect.innerHTML = '<option value="">Любой</option>';
            statuses.forEach(([id, name]) => {
                const opt = document.createElement('option');
                opt.value = id;
                opt.textContent = name;
                statusSelect.appendChild(opt);
            });

            renderTasks();
        } catch (e) {
            tbody.innerHTML = `<tr><td colspan="6" class="alert alert--error">${escapeHTML(e.message)}</td></tr>`;
        }
    }

    function renderTasks() {
        const statusFilter = statusSelect.value;
        const list = statusFilter ? allTasks.filter(t => Number(t.status_id) === Number(statusFilter)) : allTasks;

        tbody.innerHTML = '';
        if (list.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="muted" style="text-align:center;padding:24px;">Задач не найдено</td></tr>`;
            return;
        }

        const today = new Date().toISOString().split('T')[0];

        list.forEach(task => {
            const isOverdue = task.due_date && task.due_date < today && Number(task.is_final) === 0;
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${task.id}</td>
                <td><a href="kanban.html?project_id=${task.project_id}">${escapeHTML(task.title)}</a></td>
                <td>${task.assignee_name ? `<span class="avatar">${escapeHTML(task.assignee_name[0])}</span> ${escapeHTML(task.assignee_name)}` : '—'}</td>
                <td>${isOverdue ? `<span class="badge badge--danger">${escapeHTML(task.due_date)}</span>` : escapeHTML(task.due_date || '—')}</td>
                <td><span class="badge badge--${Number(task.is_final) ? 'done' : (Number(task.status_id) > 1 ? 'doing' : 'todo')}">${escapeHTML(task.status_name)}</span></td>
                <td><span class="badge badge--${task.priority === 'high' ? 'warning' : 'muted'}">${escapeHTML(task.priority)}</span></td>
            `;
            tbody.appendChild(tr);
        });
    }

    projectSelect.addEventListener('change', () => loadTasks(projectSelect.value));
    statusSelect.addEventListener('change', renderTasks);

    document.getElementById('logout-btn')?.addEventListener('click', async (e) => {
        e.preventDefault();
        try { await fetch('http://localhost:8000/api/logout.php', { method: 'POST', credentials: 'include' }); } catch (e) {}
        window.location.href = 'index.html';
    });

    loadProjects();
});