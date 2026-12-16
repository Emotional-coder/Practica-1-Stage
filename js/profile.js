document.addEventListener('DOMContentLoaded', () => {
    const nameInput = document.getElementById('prof-name');
    const emailInput = document.getElementById('prof-email');
    const roleInput = document.getElementById('prof-role');
    const profileForm = document.getElementById('profile-form');
    const passwordForm = document.getElementById('password-form');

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

    async function loadProfile() {
        const res = await fetch('http://localhost:8000/api/profile.php', { credentials: 'include' });
        if (res.status === 401) { window.location.href = 'index.html'; return; }
        const data = await res.json();
        if (!res.ok) { showToast(data.error || 'Ошибка', 'error'); return; }

        const u = data.user;
        nameInput.value = u.name;
        emailInput.value = u.email;
        roleInput.value = u.role_name;
    }

    profileForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const res = await fetch('http://localhost:8000/api/profile.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                action: 'update_profile',
                name: nameInput.value.trim(),
                email: emailInput.value.trim()
            })
        });
        if (res.status === 401) { window.location.href = 'index.html'; return; }
        const data = await res.json();
        if (res.ok) showToast('Профиль обновлен');
        else showToast(data.error || 'Ошибка сохранения', 'error');
    });

    passwordForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const res = await fetch('http://localhost:8000/api/profile.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                action: 'change_password',
                old_password: document.getElementById('prof-old-pass').value,
                new_password: document.getElementById('prof-new-pass').value
            })
        });
        if (res.status === 401) { window.location.href = 'index.html'; return; }
        const data = await res.json();
        if (res.ok) {
            showToast('Пароль обновлен');
            passwordForm.reset();
        } else {
            showToast(data.error || 'Ошибка смены пароля', 'error');
        }
    });

    document.getElementById('logout-btn')?.addEventListener('click', async (e) => {
        e.preventDefault();
        try { await fetch('http://localhost:8000/api/logout.php', { method: 'POST', credentials: 'include' }); } catch (e) {}
        window.location.href = 'index.html';
    });

    loadProfile();
});