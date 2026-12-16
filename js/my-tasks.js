document.addEventListener('DOMContentLoaded', () => {
    const tbody = document.getElementById('my-tasks-tbody');
    const today = new Date().toISOString().split('T')[0];

    function escapeHTML(str) {
        if (str === null || str === undefined) return '';
        return String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
    }

    async function loadMyTasks() {
        try {
            const response = await fetch('http://localhost:8000/api/tasks.php?mine=1', {
                method: 'GET',
                credentials: 'include'
            });

            if (response.status === 401) {
                window.location.href = 'index.html';
                return;
            }

            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Ошибка загрузки');

            const tasks = data.tasks || [];
            let overdue = 0, doing = 0, done = 0;

            tasks.forEach(t => {
                if (Number(t.is_final) === 1) done++;
                else if (Number(t.status_id) > 1) doing++;
                if (t.due_date && t.due_date < today && Number(t.is_final) === 0) overdue++;
            });

            document.getElementById('stat-total').textContent = tasks.length;
            document.getElementById('stat-overdue').textContent = overdue;
            document.getElementById('stat-doing').textContent = doing;
            document.getElementById('stat-done').textContent = done;

            tbody.innerHTML = '';

            if (tasks.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" class="muted" style="text-align:center;padding:24px;">У вас пока нет назначенных задач</td></tr>`;
                return;
            }

            tasks.forEach(task => {
                const isOverdue = task.due_date && task.due_date < today && Number(task.is_final) === 0;
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td><a href="task.html?id=${task.id}">${escapeHTML(task.title)}</a></td>
                    <td><a href="kanban.html?project_id=${task.project_id}">${escapeHTML(task.project_name || ('Проект #' + task.project_id))}</a></td>
                    <td><span class="badge badge--${Number(task.is_final) ? 'done' : (Number(task.status_id) > 1 ? 'doing' : 'todo')}">${escapeHTML(task.status_name || '')}</span></td>
                    <td>${isOverdue ? `<span class="badge badge--danger">Просрочено (${task.due_date})</span>` : escapeHTML(task.due_date || '—')}</td>
                    <td><span class="badge badge--${task.priority === 'high' ? 'warning' : 'muted'}">${escapeHTML(task.priority)}</span></td>
                `;
                tbody.appendChild(tr);
            });
        } catch (error) {
            tbody.innerHTML = `<tr><td colspan="5" class="alert alert--error">Не удалось загрузить задачи: ${escapeHTML(error.message)}</td></tr>`;
        }
    }

    document.getElementById('logout-btn')?.addEventListener('click', async (e) => {
        e.preventDefault();
        try { await fetch('http://localhost:8000/api/logout.php', { method: 'POST', credentials: 'include' }); } catch (e) {}
        window.location.href = 'index.html';
    });

    loadMyTasks();
});