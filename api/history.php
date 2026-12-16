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
$taskId = (int)($_GET['task_id'] ?? 0);

if ($taskId === 0) {
    http_response_code(400);
    echo json_encode(['error' => 'Не указан task_id']);
    exit;
}

$stmt = $pdo->prepare("SELECT project_id FROM tasks WHERE id = ?");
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
        echo json_encode(['error' => 'Нет доступа к задаче']);
        exit;
    }
}

$stmt = $pdo->prepare("
    SELECT th.id, th.action, th.created_at, u.name AS user_name
    FROM task_history th
    LEFT JOIN users u ON u.id = th.user_id
    WHERE th.task_id = ?
    ORDER BY th.created_at DESC, th.id DESC
    LIMIT 50
");
$stmt->execute([$taskId]);

echo json_encode(['history' => $stmt->fetchAll()]);