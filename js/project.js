document.addEventListener('DOMContentLoaded', () => {
    const loader = document.getElementById('project-loader');
    const content = document.getElementById('project-content');
    const tbody = document.getElementById('members-tbody');
    const addMemberBlock = document.getElementById('add-member-block');
    const actionsCol = document.getElementById('members-actions-col');
    const addForm = document.getElementById('add-member-form');
    const emailInput = document.getElementById('member-email');

    let currentProjectId = null;
    let currentProject = null;
    let members = [];
    let me = null;
    let canManageMembers = false;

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

    async function api(url, options = {}) {
        const response = await fetch(url, { credentials: 'include', ...options });
        if (!handleAuth(response)) return null;
        const data = await response.json().catch(() => ({}));
        return { response, data };
    }

    function resolveProjectId() {
        const params = new URLSearchParams(window.location.search);
        const fromUrl = parseInt(params.get('id') || params.get('project_id') || '', 10);
        if (!Number.isNaN(fromUrl) && fromUrl > 0) return fromUrl;

        const saved = parseInt(localStorage.getItem('currentProjectId') || '', 10);
        if (!Number.isNaN(saved) && saved > 0) return saved;

        return null;
    }

    async function loadPage() {
        loader.style.display = 'block';
        content.style.display = 'none';

        try {
            const meRes = await api('http://localhost:8000/api/me.php');
            if (!meRes) return;
            if (!meRes.response.ok || !meRes.data.authenticated) {
                window.location.href = 'index.html';
                return;
            }
            me = meRes.data.user;

            const projRes = await api('http://localhost:8000/api/projects.php');
            if (!projRes) return;
            if (!projRes.response.ok) throw new Error(projRes.data.error || 'Ошибка загрузки проектов');

            const projects = projRes.data.projects || [];
            if (projects.length === 0) {
                throw new Error('Нет доступных проектов');
            }

            let pid = resolveProjectId();
            if (!pid) {
                pid = parseInt(projects[0].id, 10);
            }
            currentProjectId = pid;
            localStorage.setItem('currentProjectId', String(pid));

            currentProject = projects.find(p => Number(p.id) === Number(pid));
            if (!currentProject) {
                throw new Error('Проект не найден или у вас нет к нему доступа');
            }


            const tasksRes = await api(`http://localhost:8000/api/tasks.php?project_id=${currentProjectId}`);
            if (!tasksRes) return;
            if (!tasksRes.response.ok) throw new Error(tasksRes.data.error || 'Ошибка загрузки задач');
            const tasks = tasksRes.data.tasks || [];

            const memRes = await api(`http://localhost:8000/api/members.php?project_id=${currentProjectId}`);
            if (!memRes) return;
            if (!memRes.response.ok) throw new Error(memRes.data.error || 'Ошибка загрузки участников');
            members = memRes.data.members || [];

            renderHeader(currentProject, tasks);
            renderStats(currentProject, tasks, members);
            renderMembers();
            renderProgress(currentProject);

            loader.style.display = 'none';
            content.style.display = 'block';
        } catch (error) {
            console.error(error);
            loader.style.display = 'none';
            content.style.display = 'block';
            document.getElementById('project-title').textContent = 'Ошибка';
            document.getElementById('project-description').textContent = error.message;
            tbody.innerHTML = `<tr><td colspan="4" class="alert alert--error">${escapeHTML(error.message)}</td></tr>`;
        }
    }

    function renderHeader(project, tasks) {
        document.getElementById('project-title').textContent = project.name;
        document.getElementById('project-name-breadcrumb').textContent = project.name;
        document.title = `${project.name} | ProjectHub`;

        const kanbanLink = document.getElementById('btn-open-kanban');
        if (kanbanLink) kanbanLink.href = `kanban.html?project_id=${project.id}`;

        const total = Number(project.total_tasks ?? tasks.length);
        const done = Number(project.done_tasks ?? tasks.filter(t => Number(t.is_final) === 1).length);

        const badge = document.getElementById('project-status-badge');
        if (total > 0 && done === total) {
            badge.className = 'badge badge--done';
            badge.textContent = 'Завершен';
        } else if (done > 0) {
            badge.className = 'badge badge--doing';
            badge.textContent = 'В работе';
        } else {
            badge.className = 'badge badge--todo';
            badge.textContent = 'Бэклог';
        }

        const ownerMember = members.find(m => Number(m.id) === Number(project.owner_id));
        const ownerName = ownerMember ? ownerMember.name : `ID ${project.owner_id}`;
        document.getElementById('project-meta-owner').textContent = `Владелец: ${ownerName}`;
        document.getElementById('project-description').textContent = project.description || 'Описание отсутствует';
    }

    function renderStats(project, tasks, membersList) {
        const today = new Date().toISOString().split('T')[0];
        const total = Number(project.total_tasks ?? tasks.length);
        const done = Number(project.done_tasks ?? tasks.filter(t => Number(t.is_final) === 1).length);
        const overdue = tasks.filter(t => t.due_date && t.due_date < today && Number(t.is_final) === 0).length;

        document.getElementById('stat-total').textContent = total;
        document.getElementById('stat-done').textContent = done;
        document.getElementById('stat-overdue').textContent = overdue;
        document.getElementById('stat-members').textContent = membersList.length;
    }

    function renderProgress(project) {
        const total = Number(project.total_tasks || 0);
        const done = Number(project.done_tasks || 0);
        const percent = total > 0 ? Math.round((done / total) * 100) : 0;

        document.getElementById('project-progress-text').textContent = `${percent}%`;
        const bar = document.getElementById('project-progress-bar');
        bar.style.width = `${percent}%`;
        bar.classList.toggle('progress__bar--done', percent === 100);
    }

    function renderMembers() {
        const myMembership = members.find(m => Number(m.id) === Number(me.id));
        const isManager = myMembership && myMembership.role_in_project === 'manager';
        const isAdmin = Number(me.role_id) === 1;
        canManageMembers = Boolean(isManager || isAdmin);

        actionsCol.style.display = canManageMembers ? '' : 'none';
        addMemberBlock.style.display = canManageMembers ? '' : 'none';

        tbody.innerHTML = '';

        if (members.length === 0) {
            tbody.innerHTML = `<tr><td colspan="4" class="muted" style="text-align:center;padding:16px;">Участников нет</td></tr>`;
            return;
        }

        members.forEach(member => {
            const isOwner = Number(member.id) === Number(currentProject.owner_id);
            const roleLabel = member.role_in_project === 'manager' ? 'Руководитель' : 'Участник';
            const badgeClass = member.role_in_project === 'manager' ? 'badge--muted' : 'badge--todo';

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${escapeHTML(member.name)} ${Number(member.id) === Number(me.id) ? '<span class="small muted">(вы)</span>' : ''}</td>
                <td>${escapeHTML(member.email)}</td>
                <td><span class="badge ${badgeClass}">${roleLabel}</span></td>
                <td class="actions-cell" style="${canManageMembers ? '' : 'display:none;'}">
                    ${isOwner
                        ? '<span class="small muted">Владелец</span>'
                        : `<button class="btn btn--ghost btn--sm btn-remove-member" data-user-id="${member.id}" data-name="${escapeHTML(member.name)}">Удалить</button>`
                    }
                </td>
            `;
            tbody.appendChild(tr);
        });

        // Вешаем обработчики удаления
        document.querySelectorAll('.btn-remove-member').forEach(btn => {
            btn.addEventListener('click', async () => {
                const userId = parseInt(btn.dataset.userId, 10);
                const name = btn.dataset.name || 'пользователя';
                if (!confirm(`Удалить ${name} из проекта?`)) return;

                try {
                    const res = await api('http://localhost:8000/api/members.php', {
                        method: 'DELETE',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            project_id: currentProjectId,
                            user_id: userId
                        })
                    });
                    if (!res) return;

                    if (res.response.ok) {
                        showToast('Участник удален');
                        await loadPage();
                    } else {
                        showToast(res.data.error || 'Не удалось удалить участника', 'error');
                    }
                } catch (e) {
                    showToast('Ошибка сети', 'error');
                }
            });
        });
    }

    addForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = emailInput.value.trim();
        if (!email) return;

        try {
            const res = await api('http://localhost:8000/api/members.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    project_id: currentProjectId,
                    email: email
                })
            });
            if (!res) return;

            if (res.response.status === 201) {
                emailInput.value = '';
                showToast('Участник добавлен');
                await loadPage();
            } else {
                showToast(res.data.error || 'Не удалось добавить участника', 'error');
            }
        } catch (e) {
            showToast('Ошибка сети', 'error');
        }
    });

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            try {
                await fetch('http://localhost:8000/api/logout.php', { method: 'POST', credentials: 'include' });
            } catch (e) {}
            window.location.href = 'index.html';
        });
    }

    loadPage();
});