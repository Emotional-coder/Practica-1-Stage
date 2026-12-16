<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
require 'db.php';

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Доступ запрещен. Войдите в систему.']);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];
$userId = (int)$_SESSION['user_id'];
$userRole = (int)($_SESSION['user_role'] ?? 3);

if ($method === 'GET') {
    if ($userRole === 1) {
        $stmt = $pdo->query("
            SELECT p.*,
                (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS total_tasks,
                (SELECT COUNT(*) FROM tasks t JOIN statuses s ON t.status_id = s.id WHERE t.project_id = p.id AND s.is_final = 1) AS done_tasks
            FROM projects p
            ORDER BY p.created_at DESC
        ");
    } else {
        $stmt = $pdo->prepare("
            SELECT p.*,
                (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS total_tasks,
                (SELECT COUNT(*) FROM tasks t JOIN statuses s ON t.status_id = s.id WHERE t.project_id = p.id AND s.is_final = 1) AS done_tasks
            FROM projects p
            JOIN project_members pm ON p.id = pm.project_id
            WHERE pm.user_id = ?
            ORDER BY p.created_at DESC
        ");
        $stmt->execute([$userId]);
    }

    echo json_encode(['projects' => $stmt->fetchAll()]);
    exit;
}

if ($method === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    if (!$data) $data = $_POST;

    $name = trim($data['name'] ?? '');
    $description = trim($data['description'] ?? '');

    if ($name === '') {
        http_response_code(400);
        echo json_encode(['error' => 'Название проекта обязательно']);
        exit;
    }

    try {
        $pdo->beginTransaction();

        $stmt = $pdo->prepare("INSERT INTO projects (name, description, owner_id) VALUES (?, ?, ?)");
        $stmt->execute([$name, $description, $userId]);
        $projectId = (int)$pdo->lastInsertId();

        $stmt = $pdo->prepare("INSERT INTO project_members (project_id, user_id, role_in_project) VALUES (?, ?, 'manager')");
        $stmt->execute([$projectId, $userId]);

        $statuses = [
            ['Бэклог', 1, 0],
            ['В работе', 2, 0],
            ['На проверке', 3, 0],
            ['Готово', 4, 1]
        ];
        $stmt = $pdo->prepare("INSERT INTO statuses (project_id, name, position, is_final) VALUES (?, ?, ?, ?)");
        foreach ($statuses as $s) {
            $stmt->execute([$projectId, $s[0], $s[1], $s[2]]);
        }

        $pdo->commit();

        http_response_code(201);
        echo json_encode(['message' => 'Проект успешно создан', 'project_id' => $projectId]);
    } catch (Exception $e) {
        $pdo->rollBack();
        http_response_code(500);
        echo json_encode(['error' => 'Ошибка при создании: ' . $e->getMessage()]);
    }
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Метод не поддерживается']);