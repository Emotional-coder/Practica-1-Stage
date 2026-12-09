const MOCK_DATA = {
    users: [
        { id: 1, name: "Иван Петров", role: "manager" },
        { id: 2, name: "Мария Соколова", role: "member" },
        { id: 3, name: "Алексей Кузнецов", role: "admin" }
    ],
    statuses: [
        { id: 5, name: "Бэклог", position: 1, is_final: 0 },
        { id: 6, name: "В работе", position: 2, is_final: 0 },
        { id: 7, name: "На проверке", position: 3, is_final: 0 },
        { id: 8, name: "Готово", position: 4, is_final: 1 }
    ],
    tasks: [
        { id: 152, project_id: 2, status_id: 5, title: "Написать API для задач", description: "Реализовать CRUD", priority: "high", due_date: "2025-12-10", assignee_id: 1, dependencies: [] },
        { id: 153, project_id: 2, status_id: 6, title: "Сделать проверку зависимостей", description: "Тестовая задача", priority: "medium", due_date: "2025-12-25", assignee_id: 2, dependencies: [152] },
        { id: 154, project_id: 2, status_id: 5, title: "Сверстать новую страницу", description: "", priority: "low", due_date: null, assignee_id: null, dependencies: [] }
    ]
};