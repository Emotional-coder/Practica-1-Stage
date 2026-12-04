<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
require 'db.php';

//Защита API
if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Доступ запрещен. Войдите в систему.']);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];
$userId = $_SESSION['user_id'];

if ($method === 'GET') {
    //Получаем список проектов, где пользователь является участником
    $stmt = $pdo->prepare("
        SELECT p.* 
        FROM projects p
        JOIN project_members pm ON p.id = pm.project_id
        WHERE pm.user_id = ?
    ");
    $stmt->execute([$userId]);
    $projects = $stmt->fetchAll();
    
    echo json_encode(['projects' => $projects]);

} elseif ($method === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    if (!$data) $data = $_POST;

    $name = trim($data['name'] ?? '');
    $description = trim($data['description'] ?? '');

    if (empty($name)) {
        http_response_code(400);
        echo json_encode(['error' => 'Название проекта обязательно']);
        exit;
    }

    try {
        $pdo->beginTransaction();

        //Создаем проект
        $stmt = $pdo->prepare("INSERT INTO projects (name, description, owner_id) VALUES (?, ?, ?)");
        $stmt->execute([$name, $description, $userId]);
        $projectId = $pdo->lastInsertId();

        //Добавляем создателя в участники проекта как 'manager'
        $stmt = $pdo->prepare("INSERT INTO project_members (project_id, user_id, role_in_project) VALUES (?, ?, 'manager')");
        $stmt->execute([$projectId, $userId]);

        //Создаем стандартные колонки для Kanban
        $statuses = [
            ['Бэклог', 1, 0],
            ['В работе', 2, 0],
            ['На проверке', 3, 0],
            ['Готово', 4, 1] 
        ];
        $stmt = $pdo->prepare("INSERT INTO statuses (project_id, name, position, is_final) VALUES (?, ?, ?, ?)");
        foreach ($statuses as $status) {
            $stmt->execute([$projectId, $status[0], $status[1], $status[2]]);
        }

        $pdo->commit(); //Сохраняется всё

        http_response_code(201);
        echo json_encode([
            'message' => 'Проект успешно создан',
            'project_id' => $projectId
        ]);

    } catch (Exception $e) {
        $pdo->rollBack();
        http_response_code(500);
        echo json_encode(['error' => 'Ошибка при создании: ' . $e->getMessage()]);
    }
}