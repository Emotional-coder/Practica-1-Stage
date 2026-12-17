## Система управления проектами - ProjectHub
### Этап 1 — вёрстка 
Статические страницы без PHP и JavaScript.

Запуск:
Открыть `index.html` в браузере. Сервер не требуется.

Баги:
- формы не отправляют данные
- drag-and-drop отсутствует
- Фронтенд пока не связан с API.

 Скриншоты интерфейса (1 этап):
 ПК версия:


Вход:  <img width="539" height="816" alt="index_html_1_pravka" src="https://github.com/user-attachments/assets/8b81dc2c-cd23-430e-98b2-80392bb38265" />

Регистрация:   ![Регистрация](screenshots/register_html.png)

Мои задачи:  ![Мои задачи](screenshots/my-tasks_html.png)

Проекты: ![Проекты](screenshots/projects_html.png)

Карточка проекта: ![Карточка проекта](screenshots/project_html.png)

Kanban-доска: ![Kanban](screenshots/kanban_html.png)

Календарь: <img width="1919" height="835" alt="calendar_html_pravka" src="https://github.com/user-attachments/assets/6ca4c229-cb18-4d24-8f29-bcf0db849f80" />

Отчеты: ![Отчеты](screenshots/reports_html.png)

Профиль: <img width="1920" height="670" alt="profile_html_1_pravka" src="https://github.com/user-attachments/assets/7662dc16-4434-44c4-ac96-88a316d4c223" />

Админка (Пользователи): ![Админка](screenshots/admin-users_html.png)


 Мобильная версия

 
Вход (телефон): <img width="543" height="774" alt="image" src="https://github.com/user-attachments/assets/e3aa60f4-8c65-4c38-800e-e9ca7dc7bf9b" />

Kanban-доска (телефон, 1):   <img width="1124" height="906" alt="kanban_html_mobile_1" src="https://github.com/user-attachments/assets/3b05636c-3e8f-4eaf-b507-e1a091f5f0f6" />

Kanban-доска (телефон, 2):   <img width="1150" height="907" alt="kanban_html_mobile_2" src="https://github.com/user-attachments/assets/a9cb16e1-5f37-4940-ba3f-1b2d2ce9a666" />



##  Этап 2. Бэкенд (PHP и MySQL) и REST API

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

## Документация API

Все ответы возвращаются в формате JSON. Для работы с защищенными эндпоинтами требуется активная сессия.

### 1. Аутентификация
| Метод | Эндпоинт | Описание | Тело запроса (JSON) |
| :--- | :--- | :--- | :--- |
| POST | `/api/register.php` | Регистрация | `{"name": "Имя", "email": "mail@test.ru", "password": "123"}` |
| POST | `/api/login.php` | Вход в систему | `{"email": "mail@test.ru", "password": "123"}` |
| POST | `/api/logout.php` | Выход | — |
| GET | `/api/me.php` | Проверка текущей сессии | — |

### 2. Проекты
| Метод | Эндпоинт | Описание | Тело запроса (JSON) |
| :--- | :--- | :--- | :--- |
| GET | `/api/projects.php` | Список доступных проектов | — |
| POST | `/api/projects.php` | Создать проект | `{"name": "Название", "description": "Описание"}` |

### 3. Задачи
| Метод | Эндпоинт | Описание | Тело запроса (JSON) |
| :--- | :--- | :--- | :--- |
| GET | `/api/tasks.php?project_id=1` | Задачи проекта | — |
| POST | `/api/tasks.php` | Создать задачу | `{"project_id": 1, "title": "Задача", "priority": "high"}` |
| POST | `/api/move_task.php` | Переместить (Kanban) | `{"task_id": 1, "status_id": 2, "position": 1}` |

### 4. Зависимости
| Метод | Эндпоинт | Описание | Тело запроса (JSON) |
| :--- | :--- | :--- | :--- |
| POST | `/api/add_dependency.php` | Добавить связь А -> Б | `{"task_id": 2, "depends_on_id": 1}` |

### 5. Чек-листы и Комментарии
| Метод | Эндпоинт | Описание | Тело запроса (JSON) |
| :--- | :--- | :--- | :--- |
| GET | `/api/comments.php?task_id=1` | Комментарии к задаче | — |
| POST | `/api/comments.php` | Добавить комментарий | `{"task_id": 1, "body": "Текст"}` |
| GET | `/api/checklists.php?task_id=1`| Пункты чек-листа | — |
| POST | `/api/checklists.php` | Добавить пункт | `{"task_id": 1, "text": "Пункт"}` |
| PATCH| `/api/checklists.php` | Отметить выполненным | `{"id": 1, "is_done": true}` |

Скриншоты из Postman/Thunder Client (VSC)

Код 200 - успешный логин: <img width="435" height="361" alt="200" src="https://github.com/user-attachments/assets/a9bfbeef-d375-43b6-aefb-0f0e2985758a" />


Код 201 - создание задачи:<img width="1156" height="376" alt="201(task)" src="https://github.com/user-attachments/assets/8658c1b7-7ec1-4f15-b15d-4f201a2ae7c7" />


Код 201 - зависимость:<img width="1104" height="357" alt="201(зависимость)" src="https://github.com/user-attachments/assets/b9482f38-3091-435e-bca5-7506aa5630e9" />


Код 409 - ошибка цикла:<img width="1224" height="359" alt="309" src="https://github.com/user-attachments/assets/fd9eeff9-e55e-4688-ab18-5d1d61f075c3" />


Код 400 - блокировка завершения:<img width="1304" height="306" alt="400" src="https://github.com/user-attachments/assets/c1c711ef-9582-4a0d-8f64-0f5f1f68440f" />

## Этап 3. JavaScript и интерактивность (Неделя 3)

На данном этапе интерфейс был «оживлён» с помощью JavaScript. 
Работа выполнялась на тестовых данных (файл `js/mock-data.js`), структура которых полностью повторяет ответы реального API из 2-го этапа. Это позволяет в будущем легко переключить фронтенд на работу с сервером.

Технологии, которые были применены: 
JavaScript
SortableJS

Инструкция по запуску фронтенда
1. Откройте файл `kanban.html` в браузере или через локальный сервер.
2. Убедитесь, что в коде `kanban.html` подключены скрипты `js/mock-data.js` и `js/kanban.js`.

Что было реализовано:
1. Drag-and-Drop (Kanban): Реализовано перетаскивание карточек между колонками с помощью SortableJS.
2. Альтернатива Drag-and-Drop: Внутри каждой карточки задачи добавлен выпадающий список для смены статуса без использования мыши.
3. Фильтрация: Реализован фильтр по исполнителю. При выборе сотрудника доска моментально перестраивается, показывая только его задачи.
4. Пересчёт прогресса: При перемещении задачи в колонку «Готово» полоса прогресса проекта (Progress Bar) автоматически пересчитывается в процентах.
5. Отображение зависимостей и блокировок: 
   Задачи, у которых есть незавершённые предшественники, подсвечиваются красным бейджем «Заблокирована».
   Реализована клиентская валидация: при попытке перетащить заблокированную задачу в статус «Готово» выводится предупреждение, а карточка
   возвращается на исходное место.
6. Модальное окно: По клику на название задачи открывается модальное окно с возможностью просмотра и редактирования описания и приоритета.
7. Состояния интерфейса: При загрузке данных отображаются состояния загрузки, а также обрабатываются пустые списки.

Скриншоты результата работы 3-го этапа


Drag-and-Drop: <img width="1670" height="766" alt="Kanban-switch" src="https://github.com/user-attachments/assets/af40fe01-be16-4c9f-87c0-2285b70c9441" />

Фильтрация: <img width="717" height="345" alt="Kanban-filter" src="https://github.com/user-attachments/assets/fc779e23-acd0-4d46-9dcb-a21d70486057" />

Блокировка: <img width="1670" height="736" alt="Kanban-alert" src="https://github.com/user-attachments/assets/4d575972-c61b-41b7-ab0d-e296357480b7" />

Модальное окно: <img width="614" height="750" alt="Снимок экрана 2026-12-10 125125" src="https://github.com/user-attachments/assets/cc7b6569-10bc-4716-a94d-d8024647a4a2" />

Изменение приоритета: <img width="408" height="121" alt="Снимок экрана 2026-12-10 125558" src="https://github.com/user-attachments/assets/dd0e121d-b1d6-4e42-86c4-b307992cd90f" />

Создание нового проекта: <img width="612" height="417" alt="image3" src="https://github.com/user-attachments/assets/61c4844d-6310-4964-8b7e-dce305126ec0" />

Наличие созданного проекта:<img width="333" height="247" alt="image4" src="https://github.com/user-attachments/assets/3f5a6c0c-56a7-4f5a-bf21-f03ed7ca9bca" />

Изменение задачи(до и после): <img width="1010" height="776" alt="2026-14-12" src="https://github.com/user-attachments/assets/59209be5-3a1c-48f8-861b-65a00cdd3ca6" /> <img width="419" height="191" alt="image2" src="https://github.com/user-attachments/assets/39c683ac-151f-4a24-b630-f12f914c0287" />

## Этап 4. Интеграция и защита

Фронтенд полностью подключён к PHP API и базе данных MySQL. Тестовые данные (`mock-data.js`) в рабочем режиме не используются.

### Инструкция по запуску
1. Запустите MySQL (в нашем окружении используется порт `3307`), импортируйте `db/schema.sql` и `db/seed.sql`.
2. В `api/db.php` укажите актуальные хост, порт, пользователя и пароль от БД.
3. Из корня проекта запустите встроенный сервер PHP:
   ```bash
   php -S localhost:8000
