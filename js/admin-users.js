document.addEventListener('DOMContentLoaded', () => {
    const tbody = document.getElementById('admin-users-tbody');
    let roles = [];
    let users = [];

    function escapeHTML(str) {
        if (str === null || str === undefined) return '';
        return String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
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

    async function loadUsers() {
        try {
            const res = await fetch('http://localhost:8000/api/admin_users.php', { credentials: 'include' });
            if (res.status === 401) { window.location.href = 'index.html'; return; }
            const data = await res.json();

            if (!res.ok) {
                tbody.innerHTML = `<tr><td colspan="6" class="alert alert--error">${escapeHTML(data.error || 'Нет доступа')}</td></tr>`;
                return;
            }

            roles = data.roles || [];
            users = data.users || [];
            render();
        } catch (e) {
            tbody.innerHTML = `<tr><td colspan="6" class="alert alert--error">Ошибка загрузки</td></tr>`;
        }
    }

    function render() {
        tbody.innerHTML = '';
        users.forEach(u => {
            const tr = document.createElement('tr');
            const roleOptions = roles.map(r => 
                `<option value="${r.id}" ${Number(r.id) === Number(u.role_id) ? 'selected' : ''}>${escapeHTML(r.name)}</option>`
            ).join('');

            tr.innerHTML = `
                <td>${u.id}</td>
                <td>${escapeHTML(u.name)}</td>
                <td>${escapeHTML(u.email)}</td>
                <td>
                    <select class="select role-select" data-user-id="${u.id}" style="padding:4px; font-size:13px;">
                        ${roleOptions}
                    </select>
                </td>
                <td>
                    <span class="badge badge--${Number(u.is_active) ? 'done' : 'danger'}">
                        ${Number(u.is_active) ? 'Активен' : 'Заблокирован'}
                    </span>
                </td>
                <td>
                    <button class="btn btn--sm btn-toggle-active" data-user-id="${u.id}" data-active="${Number(u.is_active)}">
                        ${Number(u.is_active) ? 'Заблокировать' : 'Разблокировать'}
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });

        tbody.querySelectorAll('.role-select').forEach(sel => {
            sel.addEventListener('change', async () => {
                const userId = parseInt(sel.dataset.userId, 10);
                const roleId = parseInt(sel.value, 10);
                await updateUser(userId, { user_id: userId, role_id: roleId });
            });
        });

        tbody.querySelectorAll('.btn-toggle-active').forEach(btn => {
            btn.addEventListener('click', async () => {
                const userId = parseInt(btn.dataset.userId, 10);
                const active = parseInt(btn.dataset.active, 10);
                await updateUser(userId, { user_id: userId, is_active: active ? 0 : 1 });
            });
        });
    }

    async function updateUser(userId, payload) {
        const res = await fetch('http://localhost:8000/api/admin_users.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload)
        });
        if (res.status === 401) { window.location.href = 'index.html'; return; }
        const data = await res.json();
        if (res.ok) {
            showToast('Пользователь обновлен');
            await loadUsers();
        } else {
            showToast(data.error || 'Ошибка', 'error');
            await loadUsers();
        }
    }

    document.getElementById('logout-btn')?.addEventListener('click', async (e) => {
        e.preventDefault();
        try { await fetch('http://localhost:8000/api/logout.php', { method: 'POST', credentials: 'include' }); } catch (e) {}
        window.location.href = 'index.html';
    });

    loadUsers();
});