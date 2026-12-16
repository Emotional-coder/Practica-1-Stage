document.addEventListener('DOMContentLoaded', () => {
    const loader = document.getElementById('roles-loader');
    const errorBox = document.getElementById('roles-error');
    const card = document.getElementById('roles-card');
    const tbody = document.getElementById('roles-tbody');
    const totalEl = document.getElementById('roles-total');
    const btnRefresh = document.getElementById('btn-refresh-roles');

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

    const ROLE_LABELS = {
        admin: 'Администратор',
        manager: 'Руководитель проекта',
        member: 'Участник'
    };

    async function loadRoles() {
        loader.style.display = 'block';
        errorBox.style.display = 'none';
        card.style.display = 'none';

        try {
            const response = await fetch('http://localhost:8000/api/admin_users.php', {
                method: 'GET',
                credentials: 'include'
            });

            if (response.status === 401) {
                window.location.href = 'index.html';
                return;
            }

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                errorBox.style.display = 'block';
                errorBox.innerHTML = `<div class="alert alert--error">${escapeHTML(data.error || 'Не удалось загрузить роли')}</div>`;
                return;
            }

            const roles = data.roles || [];
            const users = data.users || [];

            totalEl.textContent = `${roles.length} ${declOfNum(roles.length, ['роль', 'роли', 'ролей'])}`;
            tbody.innerHTML = '';

            if (roles.length === 0) {
                tbody.innerHTML = `<tr><td colspan="4" class="muted" style="text-align:center;padding:24px;">Роли не найдены</td></tr>`;
                card.style.display = 'block';
                return;
            }

            roles.forEach(role => {
                const count = users.filter(u => Number(u.role_id) === Number(role.id)).length;
                const tr = document.createElement('tr');

                const code = role.name || '';
                const human = ROLE_LABELS[code] || code;

                tr.innerHTML = `
                    <td>${role.id}</td>
                    <td>
                        <strong>${escapeHTML(human)}</strong>
                        <div class="small muted"><code>${escapeHTML(code)}</code></div>
                    </td>
                    <td>${escapeHTML(role.description || '—')}</td>
                    <td class="num">${count}</td>
                `;
                tbody.appendChild(tr);
            });

            card.style.display = 'block';
        } catch (error) {
            console.error(error);
            errorBox.style.display = 'block';
            errorBox.innerHTML = `<div class="alert alert--error">Ошибка сети. Проверьте, запущен ли сервер.</div>`;
        } finally {
            loader.style.display = 'none';
        }
    }

    function declOfNum(n, titles) {
        const cases = [2, 0, 1, 1, 1, 2];
        return titles[(n % 100 > 4 && n % 100 < 20) ? 2 : cases[(n % 10 < 5) ? n % 10 : 5]];
    }

    btnRefresh?.addEventListener('click', () => {
        loadRoles();
        showToast('Список ролей обновлен');
    });

    document.getElementById('logout-btn')?.addEventListener('click', async (e) => {
        e.preventDefault();
        try {
            await fetch('http://localhost:8000/api/logout.php', { method: 'POST', credentials: 'include' });
        } catch (e) {}
        window.location.href = 'index.html';
    });

    loadRoles();
});