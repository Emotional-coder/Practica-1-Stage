document.addEventListener('DOMContentLoaded', () => {
    const btnOpen = document.getElementById('btn-new-project');
    const modal = document.getElementById('create-project-modal');
    const container = document.getElementById('projects-container');
    const loader = document.getElementById('projects-loader');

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
        const toastContainer = document.getElementById('toast-container');
        if (!toastContainer) return;
        const toast = document.createElement('div');
        toast.className = `alert alert--${type}`;
        toast.style.marginBottom = '10px';
        toast.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
        toast.textContent = message;
        toastContainer.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }

    function handleAuth(response) {
        if (response.status === 401) {
            window.location.href = 'index.html';
            return false;
        }
        return true;
    }

    async function loadProjects() {
        if (loader) loader.style.display = 'block';
        if (container) container.innerHTML = '';

        try {
            const response = await fetch('http://localhost:8000/api/projects.php', {
                method: 'GET',
                credentials: 'include'
            });

            if (!handleAuth(response)) return;
            const data = await response.json();

            if (!response.ok) {
                showToast(data.error || 'Ошибка загрузки проектов', 'error');
                return;
            }

            const projects = data.projects || [];

            if (projects.length === 0) {
                container.innerHTML = `<div class="state"><p class="state__title">Проектов пока нет</p><p>Нажмите «+ Новый проект», чтобы создать первый.</p></div>`;
                return;
            }

            projects.forEach(project => {
                const total = Number(project.total_tasks || 0);
                const done = Number(project.done_tasks || 0);
                const percent = total > 0 ? Math.round((done / total) * 100) : 0;

                let badgeClass = 'badge--todo';
                let badgeText = 'Бэклог';
                if (total > 0 && done === total) {
                    badgeClass = 'badge--done';
                    badgeText = 'Завершен';
                } else if (total > 0 && done > 0) {
                    badgeClass = 'badge--doing';
                    badgeText = 'В работе';
                }

                const card = document.createElement('article');
                card.className = 'card';
                card.innerHTML = `
                    <div class="card__head">
                        <h2 class="card__title"><a href="project.html?id=${project.id}">${escapeHTML(project.name)}</a></h2>
                        <span class="badge ${badgeClass}">${badgeText}</span>
                    </div>
                    <div class="card__body">
                        <p class="muted small" style="margin-bottom:16px">${escapeHTML(project.description || 'Описание отсутствует')}</p>
                        <div class="row small" style="margin-bottom:6px">
                            <span>Прогресс</span>
                            <span class="spacer"></span>
                            <span class="muted">${percent}%</span>
                        </div>
                        <div class="progress" style="margin-bottom:16px">
                            <div class="progress__bar ${percent === 100 ? 'progress__bar--done' : ''}" style="width:${percent}%"></div>
                        </div>
                        <div class="row">
                            <span class="avatar" title="Вы">Я</span>
                            <span class="spacer"></span>
                            <a href="kanban.html?project_id=${project.id}" class="btn btn--sm">Открыть доску</a>
                        </div>
                    </div>
                `;
                container.appendChild(card);
            });
        } catch (error) {
            console.error(error);
            if (container) {
                container.innerHTML = `<div class="alert alert--error">Не удалось загрузить проекты. Проверьте сервер.</div>`;
            }
        } finally {
            if (loader) loader.style.display = 'none';
        }
    }

    btnOpen?.addEventListener('click', () => {
        document.getElementById('new-project-title').value = '';
        document.getElementById('new-project-desc').value = '';
        modal.classList.add('is-open');
    });

    document.getElementById('create-project-close')?.addEventListener('click', () => modal.classList.remove('is-open'));
    document.getElementById('create-project-cancel')?.addEventListener('click', () => modal.classList.remove('is-open'));

    document.getElementById('create-project-save')?.addEventListener('click', async () => {
        const title = document.getElementById('new-project-title').value.trim();
        const description = document.getElementById('new-project-desc').value.trim();

        if (!title) {
            showToast('Введите название проекта', 'error');
            return;
        }

        try {
            const response = await fetch('http://localhost:8000/api/projects.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ name: title, description })
            });

            if (!handleAuth(response)) return;
            const result = await response.json();

            if (response.ok) {
                modal.classList.remove('is-open');
                showToast('Проект создан');
                await loadProjects();
            } else {
                showToast(result.error || 'Не удалось создать проект', 'error');
            }
        } catch (error) {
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

    loadProjects();
});