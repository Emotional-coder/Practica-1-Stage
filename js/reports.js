document.addEventListener('DOMContentLoaded', () => {
    const tbody = document.getElementById('reports-tbody');

    function escapeHTML(str) {
        if (str === null || str === undefined) return '';
        return String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
    }

    async function loadReports() {
        try {
            const res = await fetch('http://localhost:8000/api/reports.php', { credentials: 'include' });
            if (res.status === 401) { window.location.href = 'index.html'; return; }
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Ошибка');

            const s = data.summary || {};
            document.getElementById('rep-projects').textContent = s.projects_count ?? 0;
            document.getElementById('rep-total').textContent = s.total_tasks ?? 0;
            document.getElementById('rep-overdue').textContent = s.overdue_tasks ?? 0;

            const mins = Number(s.total_minutes || 0);
            const hours = Math.floor(mins / 60);
            const remMins = mins % 60;
            document.getElementById('rep-time').textContent = `${hours} ч ${remMins} мин`;

            const projects = data.projects || [];
            tbody.innerHTML = '';

            if (projects.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" class="muted" style="text-align:center;padding:24px;">Нет данных</td></tr>`;
                return;
            }

            projects.forEach(p => {
                const total = Number(p.total_tasks || 0);
                const done = Number(p.done_tasks || 0);
                const overdue = Number(p.overdue_tasks || 0);
                const percent = total > 0 ? Math.round((done / total) * 100) : 0;

                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td><a href="kanban.html?project_id=${p.id}">${escapeHTML(p.name)}</a></td>
                    <td class="num">${total}</td>
                    <td class="num">${done}</td>
                    <td class="num">${overdue}</td>
                    <td>
                        <div class="row">
                            <div class="progress" style="flex:1"><div class="progress__bar ${percent === 100 ? 'progress__bar--done' : ''}" style="width:${percent}%"></div></div>
                            <span class="small muted">${percent}%</span>
                        </div>
                    </td>
                `;
                tbody.appendChild(tr);
            });
        } catch (e) {
            tbody.innerHTML = `<tr><td colspan="5" class="alert alert--error">${escapeHTML(e.message)}</td></tr>`;
        }
    }

    document.getElementById('logout-btn')?.addEventListener('click', async (e) => {
        e.preventDefault();
        try { await fetch('http://localhost:8000/api/logout.php', { method: 'POST', credentials: 'include' }); } catch (e) {}
        window.location.href = 'index.html';
    });

    loadReports();
});