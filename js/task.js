document.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(window.location.search);
    const taskId = parseInt(params.get('id') || '', 10);

    const loader = document.getElementById('task-loader');
    const content = document.getElementById('task-content');

    let currentTask = null;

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
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }

    function handleAuth(res) {
        if (res.status === 401) { window.location.href = 'index.html'; return false; }
        return true;
    }

    async function apiGet(url) {
        const res = await fetch(url, { credentials: 'include' });
        if (!handleAuth(res)) return null;
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Ошибка API');
        return data;
    }

    async function apiSend(url, method, payload) {
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload)
        });
        if (!handleAuth(res)) return null;
        const data = await res.json().catch(() => ({}));
        return { res, data };
    }

    async function init() {
        if (!taskId) {
            window.location.href = 'tasks.html';
            return;
        }

        loader.style.display = 'block';
        content.style.display = 'none';

        try {
            const data = await apiGet(`http://localhost:8000/api/task.php?id=${taskId}`);
            currentTask = data.task;

            renderTask();
            loader.style.display = 'none';
            content.style.display = 'grid';

            const stData = await apiGet(`http://localhost:8000/api/statuses.php?project_id=${currentTask.project_id}`);
            renderStatuses(stData.statuses || []);

            await Promise.all([
                loadChecklists(),
                loadComments(),
                loadHistory(),
                loadTime()
            ]);
        } catch (e) {
            loader.innerHTML = `<div class="alert alert--error">${escapeHTML(e.message)}</div>`;
        }
    }

    function renderTask() {
        const t = currentTask;
        document.title = `${t.title} | ProjectHub`;
        document.getElementById('task-title').textContent = t.title;
        document.getElementById('crumb-task').textContent = `#${t.id}`;
        document.getElementById('crumb-project').textContent = t.project_name || 'Проект';
        document.getElementById('crumb-project').href = `kanban.html?project_id=${t.project_id}`;
        document.getElementById('btn-to-kanban').href = `kanban.html?project_id=${t.project_id}`;

        document.getElementById('edit-desc').value = t.description || '';
        document.getElementById('edit-priority').value = t.priority || 'medium';
        document.getElementById('view-assignee').value = t.assignee_name || 'Не назначен';

        const statusBadge = document.getElementById('task-status-badge');
        statusBadge.textContent = t.status_name || '—';
        statusBadge.className = `badge ${Number(t.is_final) ? 'badge--done' : 'badge--doing'}`;

        const priorityBadge = document.getElementById('task-priority-badge');
        priorityBadge.textContent = t.priority || 'medium';
        priorityBadge.className = `badge badge--${t.priority === 'high' ? 'warning' : 'muted'}`;

        const blockedBadge = document.getElementById('task-blocked-badge');
        blockedBadge.style.display = t.is_blocked ? '' : 'none';

        document.getElementById('task-meta').textContent = t.due_date
            ? `Срок: ${t.due_date} · Автор: ${t.creator_name || '—'}`
            : `Без срока · Автор: ${t.creator_name || '—'}`;

        // Зависимости
        const depsBox = document.getElementById('deps-box');
        const deps = t.dependencies || [];
        if (deps.length === 0) {
            depsBox.innerHTML = '<span class="muted small">Зависимостей нет</span>';
        } else {
            depsBox.innerHTML = deps.map(d => `
                <div class="row" style="margin-bottom:6px;">
                    <span class="badge badge--${Number(d.is_final) ? 'done' : 'todo'}">${Number(d.is_final) ? 'Готова' : 'Не готова'}</span>
                    <a href="task.html?id=${d.id}">#${d.id} ${escapeHTML(d.title)}</a>
                </div>
            `).join('');
        }
    }

    function renderStatuses(statuses) {
        const sel = document.getElementById('edit-status');
        sel.innerHTML = statuses.map(s => `
            <option value="${s.id}" ${Number(s.id) === Number(currentTask.status_id) ? 'selected' : ''}>
                ${escapeHTML(s.name)}
            </option>
        `).join('');
    }

    async function loadChecklists() {
        const list = document.getElementById('chk-list');
        const data = await apiGet(`http://localhost:8000/api/checklists.php?task_id=${taskId}`);
        const items = data.checklists || [];
        document.getElementById('chk-count').textContent = items.length;

        if (items.length === 0) {
            list.innerHTML = '<span class="muted small">Пунктов нет</span>';
            return;
        }

        list.innerHTML = items.map(item => `
            <label class="check" style="display:flex; align-items:center; gap:8px; margin-bottom:4px;">
                <input type="checkbox" class="chk-toggle" data-id="${item.id}" ${Number(item.is_done) ? 'checked' : ''}>
                <span style="${Number(item.is_done) ? 'text-decoration:line-through; color:var(--c-text-muted);' : ''}">${escapeHTML(item.text)}</span>
            </label>
        `).join('');

        list.querySelectorAll('.chk-toggle').forEach(cb => {
            cb.addEventListener('change', async () => {
                const res = await apiSend('http://localhost:8000/api/checklists.php', 'PATCH', {
                    id: parseInt(cb.dataset.id, 10),
                    is_done: cb.checked
                });
                if (res && res.res.ok) loadChecklists();
            });
        });
    }

    document.getElementById('btn-add-chk')?.addEventListener('click', async () => {
        const input = document.getElementById('new-chk');
        const text = input.value.trim();
        if (!text) return;
        const res = await apiSend('http://localhost:8000/api/checklists.php', 'POST', {
            task_id: taskId,
            text
        });
        if (res && res.res.status === 201) {
            input.value = '';
            loadChecklists();
        } else if (res) {
            showToast(res.data.error || 'Ошибка', 'error');
        }
    });

    async function loadComments() {
        const box = document.getElementById('comments-list');
        const data = await apiGet(`http://localhost:8000/api/comments.php?task_id=${taskId}`);
        const comments = data.comments || [];
        document.getElementById('comments-count').textContent = comments.length;

        if (comments.length === 0) {
            box.innerHTML = '<span class="muted small">Комментариев нет</span>';
            return;
        }

        box.innerHTML = comments.map(c => `
            <div style="background: var(--c-surface-2); padding: 8px 10px; border-radius: 6px; margin-bottom: 6px; font-size: 13px;">
                <div class="row" style="justify-content:space-between; margin-bottom:4px;">
                    <strong>${escapeHTML(c.author_name || 'Пользователь')}</strong>
                    <span class="muted small">${escapeHTML((c.created_at || '').slice(0, 16))}</span>
                </div>
                <div>${escapeHTML(c.body)}</div>
            </div>
        `).join('');
    }

    document.getElementById('btn-add-comment')?.addEventListener('click', async () => {
        const input = document.getElementById('new-comment');
        const body = input.value.trim();
        if (!body) return;
        const res = await apiSend('http://localhost:8000/api/comments.php', 'POST', {
            task_id: taskId,
            body
        });
        if (res && res.res.status === 201) {
            input.value = '';
            loadComments();
        } else if (res) {
            showToast(res.data.error || 'Ошибка', 'error');
        }
    });

    async function loadHistory() {
        const list = document.getElementById('history-list');
        const data = await apiGet(`http://localhost:8000/api/history.php?task_id=${taskId}`);
        const hist = data.history || [];
        if (hist.length === 0) {
            list.innerHTML = '<li class="muted small">История пуста</li>';
            return;
        }
        list.innerHTML = hist.map(h => `
            <li>
                <strong>${escapeHTML((h.created_at || '').slice(0, 16))}</strong> —
                ${escapeHTML(h.user_name || 'Пользователь')}: ${escapeHTML(h.action)}
            </li>
        `).join('');
    }

    async function loadTime() {
        const list = document.getElementById('time-list');
        const totalEl = document.getElementById('time-total');
        const data = await apiGet(`http://localhost:8000/api/time.php?task_id=${taskId}`);
        const entries = data.entries || [];
        const total = Number(data.total_minutes || 0);

        totalEl.textContent = total >= 60 ? `${Math.floor(total/60)} ч ${total%60} мин` : `${total} мин`;

        if (entries.length === 0) {
            list.innerHTML = '<span class="muted small">Записей нет</span>';
            return;
        }
        list.innerHTML = entries.map(e => `
            <div style="background: var(--c-surface-2); padding: 6px 8px; border-radius: 6px; margin-bottom: 4px;">
                <strong>${escapeHTML(e.user_name || '')}</strong> — ${Number(e.minutes)} мин
                <span class="muted small">(${escapeHTML(e.spent_on || '')})</span>
                ${e.comment ? `<div class="muted small">${escapeHTML(e.comment)}</div>` : ''}
            </div>
        `).join('');
    }

    document.getElementById('btn-add-time')?.addEventListener('click', async () => {
        const minutes = parseInt(document.getElementById('time-min').value, 10);
        const comment = document.getElementById('time-comment').value.trim();
        if (!minutes || minutes <= 0) {
            showToast('Укажите минуты', 'error');
            return;
        }
        const res = await apiSend('http://localhost:8000/api/time.php', 'POST', {
            task_id: taskId,
            minutes,
            comment
        });
        if (res && res.res.status === 201) {
            document.getElementById('time-min').value = '';
            document.getElementById('time-comment').value = '';
            await loadTime();
            await loadHistory();
        } else if (res) {
            showToast(res.data.error || 'Ошибка', 'error');
        }
    });

    document.getElementById('btn-save-task')?.addEventListener('click', async () => {
        const title = currentTask.title;
        const description = document.getElementById('edit-desc').value;
        const priority = document.getElementById('edit-priority').value;
        const newStatusId = parseInt(document.getElementById('edit-status').value, 10);

        const res = await apiSend('http://localhost:8000/api/update_task.php', 'POST', {
            task_id: taskId,
            title,
            description,
            priority
        });
        if (!res) return;
        if (!res.res.ok) {
            showToast(res.data.error || 'Ошибка сохранения', 'error');
            return;
        }

        if (newStatusId && Number(newStatusId) !== Number(currentTask.status_id)) {
            const moveRes = await apiSend('http://localhost:8000/api/move_task.php', 'POST', {
                task_id: taskId,
                status_id: newStatusId,
                position: 1
            });
            if (moveRes && !moveRes.res.ok) {
                showToast(moveRes.data.error || 'Ошибка смены статуса', 'error');
                return;
            }
        }

        showToast('Задача сохранена');
        await init();
    });

    document.getElementById('logout-btn')?.addEventListener('click', async (e) => {
        e.preventDefault();
        try { await fetch('http://localhost:8000/api/logout.php', { method: 'POST', credentials: 'include' }); } catch (e) {}
        window.location.href = 'index.html';
    });

    init();
});