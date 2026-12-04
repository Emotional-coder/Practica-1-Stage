Система управления проектами - ProjectHub
Этап 1 — вёрстка 
Статические страницы без PHP и JavaScript.

Запуск:
Открыть `index.html` в браузере. Сервер не требуется.

Баги:
- формы не отправляют данные
- drag-and-drop отсутствует
- Фронтенд пока не связан с API.

 Скриншоты интерфейса (1 этап):
 ПК версия:


Вход:  ![Вход](screenshots/index_html.png)

Регистрация:   ![Регистрация](screenshots/register_html.png)

Мои задачи:  ![Мои задачи](screenshots/my-tasks_html.png)

Проекты: ![Проекты](screenshots/projects_html.png)

Карточка проекта: ![Карточка проекта](screenshots/project_html.png)

Kanban-доска: ![Kanban](screenshots/kanban_html.png)

Календарь: ![Календарь](screenshots/calendar_html.png)

Отчеты: ![Отчеты](screenshots/reports_html.png)

Профиль: ![Профиль](screenshots/profile_html.png)

Админка (Пользователи): ![Админка](screenshots/admin-users_html.png)


 Мобильная версия

 
Вход (телефон): ![Вход мобильный](screenshots/index_html(телефон).png)

Kanban-доска (телефон, 1):    <img width="1124" height="906" alt="kanban_html_mobile_1" src="https://github.com/user-attachments/assets/3b05636c-3e8f-4eaf-b507-e1a091f5f0f6" />

Kanban-доска (телефон, 2):    <img width="1150" height="907" alt="kanban_html_mobile_2" src="https://github.com/user-attachments/assets/a9cb16e1-5f37-4940-ba3f-1b2d2ce9a666" />

Мои задачи (телефон): ![Мои задачи мобильные](screenshots/my-tasks_html(телефон).png)



Этап 2. Бэкенд (PHP и MySQL) и REST API

На данном этапе реализован сервер на PHP и база данных MySQL. 
API работает независимо от фронтенда и возвращает данные в формате JSON.

Технологии, которые были применены:

PHP 8.0
MySQL 8.0 
Встроенный веб-сервер PHP


Инструкция по запуску (Локально)

1.База данных: 
    Импортируйте файл `db/schema.sql` в ваш MySQL сервер 
    Импортируйте файл `db/seed.sql`
    Настройте подключение в файле `api/db.php` 
2.Сервер:
   Откройте терминал в корневой папке проекта.
   Запустите встроенный сервер PHP: `php -S localhost:8000`
3.API будет доступно по адресу: `http://localhost:8000/api/`

Структура Базы Данных
База данных `project_management` состоит из 11 связанных таблиц :
 `roles`, `users`, `projects`, `project_members`
 `statuses`, `tasks`, `task_dependencies`
 `checklists`, `comments`, `time_entries`, `task_history`

Тестовые аккаунты 
Для проверки авторизации используйте:
 Руководитель: `ivan@example.com` / пароль: `password123`
 Участник: `maria@example.com` / пароль: `password123`
 Администратор: `alexey@example.com` / пароль: `password123`

Документация API:

Все ответы возвращаются в формате JSON. Для работы с защищенными эндпоинтами требуется активная сессия

1. Аутентификация
| Метод | Эндпоинт | Описание | Тело запроса (JSON) |
| POST | `/api/register.php` | Регистрация | `{"name": "Имя", "email": "mail@test.ru", "password": "123"}` |
| POST | `/api/login.php` | Вход в систему | `{"email": "mail@test.ru", "password": "123"}` |
| POST | `/api/logout.php` | Выход | — |
| GET | `/api/me.php` | Проверка текущей сессии | — |

2. Проекты
| Метод | Эндпоинт | Описание | Тело запроса (JSON) |
| GET | `/api/projects.php` | Список доступных проектов | — |
| POST | `/api/projects.php` | Создать проект | `{"name": "Название", "description": "Описание"}` |

3. Задачи
| Метод | Эндпоинт | Описание | Тело запроса (JSON) |
| GET | `/api/tasks.php?project_id=1` | Задачи проекта | — |
| POST | `/api/tasks.php` | Создать задачу | `{"project_id": 1, "title": "Задача", "priority": "high"}` |
| POST | `/api/move_task.php` | Переместить (Kanban) | `{"task_id": 1, "status_id": 2, "position": 1}` |

4. Зависимости
| Метод | Эндпоинт | Описание | Тело запроса (JSON) |
| POST | `/api/add_dependency.php` | Добавить связь А -> Б | `{"task_id": 2, "depends_on_id": 1}` |

5. Чек-листы и Комментарии
| Метод | Эндпоинт | Описание | Тело запроса (JSON) |
| GET | `/api/comments.php?task_id=1` | Комментарии к задаче | — |
| POST | `/api/comments.php` | Добавить комментарий | `{"task_id": 1, "body": "Текст"}` |
| GET | `/api/checklists.php?task_id=1`| Пункты чек-листа | — |
| POST | `/api/checklists.php` | Добавить пункт | `{"task_id": 1, "text": "Пункт"}` |
| PATCH| `/api/checklists.php` | Отметить выполненным | `{"id": 1, "is_done": true}` |
