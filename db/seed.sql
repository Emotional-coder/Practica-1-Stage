USE project_management;

INSERT INTO roles (id, name, description) VALUES
(1, 'admin', 'Администратор'),
(2, 'manager', 'Руководитель проекта'),
(3, 'member', 'Участник');

INSERT INTO users (id, role_id, name, email, password_hash, is_active) VALUES
(1, 2, 'Иван Петров', 'ivan@example.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 1),
(2, 3, 'Мария Соколова', 'maria@example.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 1),
(3, 1, 'Алексей Кузнецов', 'alexey@example.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 1);

INSERT INTO projects (id, name, description, owner_id) VALUES
(1, 'Сайт компании', 'Разработка корпоративного сайта с личным кабинетом', 1);

INSERT INTO project_members (project_id, user_id, role_in_project) VALUES
(1, 1, 'manager'),
(1, 2, 'member'),
(1, 3, 'member');

INSERT INTO statuses (id, project_id, name, position, is_final) VALUES
(1, 1, 'Бэклог', 1, 0),
(2, 1, 'В работе', 2, 0),
(3, 1, 'На проверке', 3, 0),
(4, 1, 'Готово', 4, 1);

INSERT INTO tasks (id, project_id, status_id, creator_id, assignee_id, title, description, priority, due_date, position) VALUES
(138, 1, 2, 1, 1, 'Спроектировать схему базы данных', 'Создать ER-диаграмму и SQL-скрипт', 'high', '2025-12-14', 1),
(142, 1, 2, 1, 2, 'Реализовать авторизацию на PHP', 'Хеширование паролей, сессии', 'high', '2025-12-19', 2),
(147, 1, 1, 1, NULL, 'Личный кабинет пользователя', 'Страница профиля и настройки', 'medium', '2025-12-25', 1),
(151, 1, 1, 1, NULL, 'Разграничение прав', 'Проверка ролей на сервере', 'medium', '2025-12-28', 2);

INSERT INTO task_dependencies (task_id, depends_on_task_id) VALUES
(142, 138),
(147, 142);

INSERT INTO checklists (task_id, text, is_done, position) VALUES
(142, 'Создать таблицу users', 1, 1),
(142, 'Реализовать регистрацию', 1, 2),
(142, 'Реализовать вход и сессию', 0, 3),
(142, 'Проверить защиту от SQL-инъекций', 0, 4);

INSERT INTO projects (id, name, description, owner_id) VALUES
(3, 'Тестовый проект', 'Учебный проект по практике', 1);

INSERT INTO project_members (project_id, user_id, role_in_project) VALUES
(3, 1, 'manager'),
(3, 2, 'member'),
(3, 3, 'member');

INSERT INTO statuses (id, project_id, name, position, is_final) VALUES
(5, 3, 'Бэклог', 1, 0),
(6, 3, 'В работе', 2, 0),
(7, 3, 'На проверке', 3, 0),
(8, 3, 'Готово', 4, 1);

INSERT INTO tasks (id, project_id, status_id, creator_id, assignee_id, title, description, priority, due_date, position) VALUES
(157, 3, 5, 1, 1, 'Тест нового проекта', 'Тест', 'medium', NULL, 1),
(158, 3, 5, 1, 1, 'Тест Б', '', 'low', NULL, 2),
(159, 3, 5, 1, 1, 'Тест В', '', 'low', NULL, 3);

INSERT INTO task_dependencies (task_id, depends_on_task_id) VALUES
(157, 158),
(158, 159);