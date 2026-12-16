<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
require 'db.php';

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Доступ запрещен']);
    exit;
}

$userId = (int)$_SESSION['user_id'];
$userRole = (int)($_SESSION['user_role'] ?? 3);
$taskId = (int)($_GET['id'] ?? 0);

if ($taskId === 0) {
    http_response_code(400);
    echo json_encode(['error' => 'Не указан id задачи']);
    exit;
}

$stmt = $pdo->prepare("
    SELECT t.*, 
           p.name AS project_name, 
           s.name AS status_name, 
           s.is_final,
           u.name AS assignee_name,
           cr.name AS creator_name
    FROM tasks t
    JOIN projects p ON p.id = t.project_id
    JOIN statuses s ON s.id = t.status_id
    LEFT JOIN users u ON u.id = t.assignee_id
    LEFT JOIN users cr ON cr.id = t.creator_id
    WHERE t.id = ?
");
$stmt->execute([$taskId]);
$task = $stmt->fetch();

if (!$task) {
    http_response_code(404);
    echo json_encode(['error' => 'Задача не найдена']);
    exit;
}

if ($userRole !== 1) {
    $stmt = $pdo->prepare("SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?");
    $stmt->execute([$task['project_id'], $userId]);
    if (!$stmt->fetch()) {
        http_response_code(403);
        echo json_encode(['error' => 'Нет доступа к этой задаче']);
        exit;
    }
}
$stmt = $pdo->prepare("
    SELECT dt.id, dt.title, ds.is_final
    FROM task_dependencies td
    JOIN tasks dt ON dt.id = td.depends_on_task_id
    JOIN statuses ds ON ds.id = dt.status_id
    WHERE td.task_id = ?
");
$stmt->execute([$taskId]);
$deps = $stmt->fetchAll();

$task['dependencies'] = $deps;
$task['is_blocked'] = false;
foreach ($deps as $d) {
    if ((int)$d['is_final'] === 0) {
        $task['is_blocked'] = true;
        break;
    }
}

echo json_encode(['task' => $task]);