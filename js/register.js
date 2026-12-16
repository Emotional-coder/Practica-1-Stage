document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('register-form');
    const nameInput = document.getElementById('reg-name');
    const emailInput = document.getElementById('reg-email');
    const passInput = document.getElementById('reg-password');
    const passRepeatInput = document.getElementById('reg-password-repeat');
    const agreeInput = document.getElementById('reg-agree');
    const submitBtn = document.getElementById('reg-submit');

    function showToast(message, type = 'error') {
        const container = document.getElementById('toast-container');
        if (!container) { alert(message); return; }
        const toast = document.createElement('div');
        toast.className = `alert alert--${type}`;
        toast.style.marginBottom = '10px';
        toast.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => toast.remove(), 3500);
    }

    form?.addEventListener('submit', async (e) => {
        e.preventDefault();

        const name = nameInput.value.trim();
        const email = emailInput.value.trim();
        const password = passInput.value;
        const passwordRepeat = passRepeatInput.value;

        if (!name || !email || !password) {
            showToast('Заполните все обязательные поля');
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            showToast('Некорректный e-mail');
            return;
        }

        if (password.length < 6) {
            showToast('Пароль должен содержать минимум 6 символов');
            return;
        }

        if (password !== passwordRepeat) {
            showToast('Пароли не совпадают');
            return;
        }

        if (agreeInput && !agreeInput.checked) {
            showToast('Подтвердите согласие с правилами');
            return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = 'Регистрация...';

        try {
            const response = await fetch('http://localhost:8000/api/register.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ name, email, password })
            });

            const result = await response.json().catch(() => ({}));

            if (response.ok) {
                showToast('Аккаунт создан! Теперь войдите.', 'success');
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 800);
            } else {
                showToast(result.error || 'Не удалось зарегистрироваться');
            }
        } catch (error) {
            console.error(error);
            showToast('Ошибка сети. Проверьте, запущен ли сервер.');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Зарегистрироваться';
        }
    });
});