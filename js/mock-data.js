const MOCK_DATA = {
    users: [
        { id: 1, name: "Иван Петров", role: "manager" },
        { id: 2, name: "Мария Соколова", role: "member" }
    ],
    statuses: [
        { id: 1, name: "Бэклог", is_final: 0 },
        { id: 2, name: "В работе", is_final: 0 },
        { id: 3, name: "На проверке", is_final: 0 },
        { id: 4, name: "Готово", is_final: 1 }
    ],
    tasks: [
        { id: 138, project_id: 1, status_id: 1, title: "Спроектировать схему базы данных", priority: "high", due_date: "2025-12-14", assignee_id: 1, assignee_name: "Иван Петров" },
        { id: 142, project_id: 1, status_id: 2, title: "Реализовать авторизацию на PHP", priority: "medium", due_date: "2025-12-19", assignee_id: 2, assignee_name: "Мария Соколова" }
    ]
};