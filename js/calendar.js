document.addEventListener('DOMContentLoaded', () => {
    const projectSelect = document.getElementById('cal-project-select');
    const loader = document.getElementById('cal-loader');
    const content = document.getElementById('cal-content');
    const grid = document.getElementById('cal-grid');
    const monthTitle = document.getElementById('cal-month-title');
    const mobileList = document.getElementById('cal-mobile-list');
    const depsBlock = document.getElementById('cal-deps');

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const todayStr = new Date().toISOString().split('T')[0];

    let allTasks = [];

    function escapeHTML(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;')
            .replaceAll("'", '&#039;');
    }

    async function apiGet(url) {
        const res = await fetch(url, { credentials: 'include' });
        if (res.status === 401) {
            window.location.href = 'index.html';
            return null;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Ошибка API');
        return data;
    }

    async function init() {
        loader.style.display = 'block';
        content.style.display = 'none';

        try {
            const projData = await apiGet('http://localhost:8000/api/projects.php');
            const projects = projData.projects || [];
            if (projects.length === 0) throw new Error('Нет доступных проектов');

            projectSelect.innerHTML = '';
            projects.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = p.name;
                projectSelect.appendChild(opt);
            });

            const saved = localStorage.getItem('currentProjectId');
            if (saved && projects.some(p => Number(p.id) === Number(saved))) {
                projectSelect.value = saved;
            }

            await loadTasks(projectSelect.value);
            loader.style.display = 'none';
            content.style.display = 'block';
        } catch (e) {
            loader.style.display = 'block';
            loader.innerHTML = `<div class="alert alert--error">${escapeHTML(e.message)}</div>`;
        }
    }

    async function loadTasks(projectId) {
        if (!projectId) return;
        localStorage.setItem('currentProjectId', String(projectId));

        const data = await apiGet(`http://localhost:8000/api/tasks.php?project_id=${projectId}`);
        allTasks = data.tasks || [];

        renderCalendar(allTasks);
        renderDeps(allTasks);
    }

    function renderCalendar(tasks) {
        const monthNames = [
            'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
            'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
        ];
        monthTitle.textContent = `${monthNames[month]} ${year}`;

        grid.innerHTML = '';
        ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].forEach(d => {
            const el = document.createElement('div');
            el.className = 'cal__dow';
            el.textContent = d;
            grid.appendChild(el);
        });

        const firstDay = new Date(year, month, 1);
        const startOffset = (firstDay.getDay() + 6) % 7; // Пн = 0
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        for (let i = 0; i < startOffset; i++) {
            const el = document.createElement('div');
            el.className = 'cal__day cal__day--out';
            grid.appendChild(el);
        }

        const tasksByDate = {};
        tasks.forEach(t => {
            if (!t.due_date) return;
            if (!tasksByDate[t.due_date]) tasksByDate[t.due_date] = [];
            tasksByDate[t.due_date].push(t);
        });

        const sortedDated = tasks
            .filter(t => t.due_date)
            .sort((a, b) => a.due_date.localeCompare(b.due_date));

        mobileList.innerHTML = '';
        if (sortedDated.length === 0) {
            mobileList.innerHTML = '<li class="muted">Задач со сроками нет</li>';
        } else {
            sortedDated.forEach(t => {
                const isOverdue = t.due_date < todayStr && Number(t.is_final) === 0;
                const isDone = Number(t.is_final) === 1;
                const li = document.createElement('li');
                li.innerHTML = `
                    <strong>${escapeHTML(t.due_date)}</strong> —
                    ${escapeHTML(t.title)}
                    ${isDone ? '<span class="badge badge--done">Готово</span>' : (isOverdue ? '<span class="badge badge--danger">Просрочено</span>' : '<span class="badge badge--doing">' + escapeHTML(t.status_name || '') + '</span>')}
                `;
                mobileList.appendChild(li);
            });
        }

        for (let day = 1; day <= daysInMonth; day++) {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const cell = document.createElement('div');
            cell.className = 'cal__day';
            if (dateStr === todayStr) cell.classList.add('cal__day--today');

            const num = document.createElement('span');
            num.className = 'cal__num';
            num.textContent = day;
            cell.appendChild(num);

            const dayTasks = tasksByDate[dateStr] || [];
            dayTasks.forEach(t => {
                const ev = document.createElement('div');
                const isDone = Number(t.is_final) === 1;
                const isOverdue = dateStr < todayStr && !isDone;
                ev.className = `cal__ev ${isDone ? 'cal__ev--done' : (isOverdue ? 'cal__ev--overdue' : '')}`;
                ev.textContent = t.title;
                ev.title = `${t.title} (${t.priority})`;
                cell.appendChild(ev);
            });

            grid.appendChild(cell);
        }
    }

    function renderDeps(tasks) {
        const withDeps = tasks.filter(t => (t.dependencies || []).length > 0);
        if (withDeps.length === 0) {
            depsBlock.innerHTML = '<p class="muted small" style="margin:0;">У задач этого проекта пока нет зависимостей.</p>';
            return;
        }

        depsBlock.innerHTML = withDeps.map(t => {
            const depsHtml = t.dependencies.map(d => `
                <div class="row" style="padding-left:16px; margin:4px 0;">
                    <span class="badge badge--${Number(d.is_final) === 1 ? 'done' : 'blocked'}">
                        ${Number(d.is_final) === 1 ? 'Готово' : 'Не готова'}
                    </span>
                    <span>#${d.id} ${escapeHTML(d.title)}</span>
                </div>
            `).join('');

            return `
                <div style="margin-bottom:14px;">
                    <div class="row">
                        <span class="badge badge--${Number(t.is_final) === 1 ? 'done' : 'doing'}">${escapeHTML(t.status_name || '')}</span>
                        <strong>#${t.id} ${escapeHTML(t.title)}</strong>
                        ${t.is_blocked ? '<span class="badge badge--blocked">Заблокирована</span>' : ''}
                    </div>
                    <div class="small muted" style="margin-left:12px;">&darr; зависит от:</div>
                    ${depsHtml}
                </div>
            `;
        }).join('');
    }

    projectSelect.addEventListener('change', async () => {
        loader.style.display = 'block';
        content.style.display = 'none';
        try {
            await loadTasks(projectSelect.value);
        } finally {
            loader.style.display = 'none';
            content.style.display = 'block';
        }
    });

    document.getElementById('logout-btn')?.addEventListener('click', async (e) => {
        e.preventDefault();
        try {
            await fetch('http://localhost:8000/api/logout.php', { method: 'POST', credentials: 'include' });
        } catch (e) {}
        window.location.href = 'index.html';
    });

    init();
});