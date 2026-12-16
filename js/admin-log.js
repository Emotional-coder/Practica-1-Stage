document.addEventListener('DOMContentLoaded', () => {
    const loader = document.getElementById('log-loader');
    const errorBox = document.getElementById('log-error');
    const card = document.getElementById('log-card');
    const tbody = document.getElementById('log-tbody');
    const totalEl = document.getElementById('log-total');
    const searchInput = document.getElementById('log-search');
    const btnRefresh = document.getElementById('btn-refresh-log');

    let allLog = [];

    function escapeHTML(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;')
            .replaceAll("'", '&#039;');
    }

    function formatDateTime(str) {
        if (!str) return '—';
        return String(str).slice(0, 16).replace('T', ' ');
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

    function getActionBadge(action) {
        const text = String(action || '').toLowerCase();
        if (text.includes('создал')) return 'badge--doing';
        if (text.includes('перемест')) return 'badge--review';
        if (text.includes('обнов') || text.includes('измен')) return 'badge--warning';
        if (text.includes('трудозатрат')) return 'badge--done';
        if (text.includes('коммент')) return 'badge--muted';
        return 'badge--todo';
    }

    async function loadLog() {
        loader.style.display = 'block';
        errorBox.style.display = 'none';
        card.style.display = 'none';

        try {
            const response = await fetch('http://localhost:8000/api/admin_log.php', {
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
                errorBox.innerHTML = `<div class="alert alert--error">${escapeHTML(data.error || 'Не удалось загрузить журнал')}</div>`;
                return;
            }

            allLog = data.log || [];
            renderLog();
            card.style.display = 'block';
        } catch (error) {
            console.error(error);
            errorBox.style.display = 'block';
            errorBox.innerHTML = `<div class="alert alert--error">Ошибка сети. Проверьте, запущен ли сервер.</div>`;
        } finally {
            loader.style.display = 'none';
        }
    }

    function renderLog() {
        const query = (searchInput?.value || '').trim().toLowerCase();
        const filtered = query
            ? allLog.filter(row => {
                const haystack = [
                    row.user_name || '',
                    row.action || '',
                    row.task_title || '',
                    String(row.task_id || '')
                ].join(' ').toLowerCase();
                return haystack.includes(query);
            })
            : allLog;

        totalEl.textContent = `${filtered.length} ${declOfNum(filtered.length, ['запись', 'записи', 'записей'])}`;

        tbody.innerHTML = '';

        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="4" class="muted" style="text-align:center;padding:24px;">${query ? 'Ничего не найдено' : 'Записей пока нет'}</td></tr>`;
            return;
        }

        filtered.forEach(row => {
            const tr = document.createElement('tr');
            const badgeClass = getActionBadge(row.action);

            tr.innerHTML = `
                <td>${escapeHTML(formatDateTime(row.created_at))}</td>
                <td>${escapeHTML(row.user_name || '—')}</td>
                <td><span class="badge ${badgeClass}">${escapeHTML(row.action || '')}</span></td>
                <td>
                    ${row.task_id
                        ? `<a href="kanban.html?project_id=${encodeURIComponent(localStorage.getItem('currentProjectId') || '')}">#${row.task_id}</a> ${escapeHTML(row.task_title || '')}`
                        : '—'}
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    function declOfNum(n, titles) {
        const cases = [2, 0, 1, 1, 1, 2];
        return titles[(n % 100 > 4 && n % 100 < 20) ? 2 : cases[(n % 10 < 5) ? n % 10 : 5]];
    }

    searchInput?.addEventListener('input', renderLog);

    btnRefresh?.addEventListener('click', async () => {
        await loadLog();
        showToast('Журнал обновлен');
    });

    document.getElementById('logout-btn')?.addEventListener('click', async (e) => {
        e.preventDefault();
        try {
            await fetch('http://localhost:8000/api/logout.php', { method: 'POST', credentials: 'include' });
        } catch (e) {}
        window.location.href = 'index.html';
    });

    loadLog();
});