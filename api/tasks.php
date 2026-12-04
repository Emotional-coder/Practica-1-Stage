<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
require 'db.php';

//Проверка авторизации
if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Доступ запрещен. Войдите в систему.']);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];
$userId = $_SESSION['user_id'];

// Получение списка задач 
if ($method === 'GET') {
    $projectId = isset($_GET['project_id']) ? (int)$_GET['project_id'] : 0;
    
    if ($projectId === 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Не указан ID проекта']);
        exit;
    }

    //Проверяем, является ли пользователь участником этого проекта
    $stmt = $pdo->prepare("SELECT role_in_project FROM project_members WHERE project_id = ? AND user_id = ?");
    $stmt->execute([$projectId, $userId]);
    if (!$stmt->fetch()) {
        http_response_code(403); // Forbidden
        echo json_encode(['error' => 'У вас нет доступа к этому проекту']);
        exit;
    }

    //Получаем задачи (с именами исполнителей и статусов)
    $stmt = $pdo->prepare("
        SELECT t.*, u.name as assignee_name, s.name as status_name 
        FROM tasks t
        LEFT JOIN users u ON t.assignee_id = u.id
        JOIN statuses s ON t.status_id = s.id
        WHERE t.project_id = ?
        ORDER BY t.status_id, t.position ASC
    ");
    $stmt->execute([$projectId]);
    $tasks = $stmt->fetchAll();
    
    echo json_encode(['tasks' => $tasks]);
}

//Создание новой задачи 
elseif ($method === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    if (!$data) $data = $_POST;

    $projectId = (int)($data['project_id'] ?? 0);
    $title = trim($data['title'] ?? '');
    $description = trim($data['description'] ?? '');
    $assigneeId = !empty($data['assignee_id']) ? (int)$data['assignee_id'] : null;
    $priority = $data['priority'] ?? 'medium';
    $dueDate = !empty($data['due_date']) ? $data['due_date'] : null;

    if ($projectId === 0 || empty($title)) {
        http_response_code(400);
        echo json_encode(['error' => 'ID проекта и название задачи обязательны']);
        exit;
    }

    //Проверка прав (пользователь должен быть в проекте)
    $stmt = $pdo->prepare("SELECT role_in_project FROM project_members WHERE project_id = ? AND user_id = ?");
    $stmt->execute([$projectId, $userId]);
    if (!$stmt->fetch()) {
        http_response_code(403);
        echo json_encode(['error' => 'Нет прав на добавление задач в этот проект']);
        exit;
    }

    //Если указан исполнитель, проверяем, что он тоже участник проекта
    if ($assigneeId !== null) {
        $stmt = $pdo->prepare("SELECT id FROM project_members WHERE project_id = ? AND user_id = ?");
        $stmt->execute([$projectId, $assigneeId]);
        if (!$stmt->fetch()) {
            http_response_code(400);
            echo json_encode(['error' => 'Исполнитель не является участником проекта']);
            exit;
        }
    }

    try {
        //Находим первый статус (Бэклог) для новой задачи
        $stmt = $pdo->prepare("SELECT id FROM statuses WHERE project_id = ? ORDER BY position ASC LIMIT 1");
        $stmt->execute([$projectId]);
        $status = $stmt->fetch();
        
        //Если статусов нет (ошибка), создаем дефолтный или берем 1
        $statusId = $status ? $status['id'] : 1; 

        //Определяем позицию для новой задачи (в конец колонки)
        $stmt = $pdo->prepare("SELECT MAX(position) as max_pos FROM tasks WHERE project_id = ? AND status_id = ?");
        $stmt->execute([$projectId, $statusId]);
        $pos = $stmt->fetch();
        $newPosition = ($pos['max_pos'] ?? 0) + 1;

        //Создаем задачу
        $stmt = $pdo->prepare("INSERT INTO tasks (project_id, status_id, creator_id, assignee_id, title, description, priority, due_date, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([$projectId, $statusId, $userId, $assigneeId, $title, $description, $priority, $dueDate, $newPosition]);
        
        $taskId = $pdo->lastInsertId();

        //Записываем в историю
        $stmt = $pdo->prepare("INSERT INTO task_history (task_id, user_id, action) VALUES (?, ?, 'Создал задачу')");
        $stmt->execute([$taskId, $userId]);

        http_response_code(201);
        echo json_encode([
            'message' => 'Задача успешно создана',
            'task_id' => $taskId
        ]);
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Ошибка сервера: ' . $e->getMessage()]);
    }
}