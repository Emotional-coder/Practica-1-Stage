document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');
    
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;

            try {
                const response = await fetch('http://localhost:8000/api/login.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({ email, password })
                });

                const result = await response.json();

                if (response.ok) {
                    window.location.href = 'my-tasks.html';
                } else {
                    alert(result.error || 'Неверный логин или пароль');
                }
            } catch (error) {
                console.error('Ошибка входа:', error);
                alert('Ошибка сети. Проверьте, запущен ли сервер.');
            }
        });
    }
});