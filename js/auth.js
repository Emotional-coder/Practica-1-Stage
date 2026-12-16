document.addEventListener('DOMContentLoaded', async () => {
    try {
        const response = await fetch('http://localhost:8000/api/me.php', {
            method: 'GET',
            credentials: 'include'
        });

        const data = await response.json();

        if (data.authenticated) {
            const userChip = document.querySelector('.user-chip');
            if (userChip) {
                const avatar = userChip.querySelector('.avatar');
                const nameSpan = userChip.querySelector('span:not(.avatar)');
                const roleBadge = userChip.querySelector('.badge');

                if (avatar) avatar.textContent = data.user.name.charAt(0).toUpperCase();
                if (nameSpan) nameSpan.textContent = data.user.name;

                if (roleBadge) {
                    let roleName = 'Участник';
                    if (Number(data.user.role_id) === 1) roleName = 'Администратор';
                    if (Number(data.user.role_id) === 2) roleName = 'Руководитель';
                    roleBadge.textContent = roleName;
                }
            }
        } else {
            window.location.href = 'index.html';
        }
    } catch (error) {
        console.error('Ошибка проверки авторизации:', error);
    }
});