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
$method = $_SERVER['REQUEST_METHOD'];

$taskId = 0;
$data = [];
if ($method === 'GET') {
    $taskId = (int)($_GET['task_id'] ?? 0);
} elseif ($method === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true) ?? [];
    $taskId = (int)($data['task_id'] ?? 0);
}

if ($taskId === 0) {
    http_response_code(400);
    echo json_encode(['error' => 'Не указан ID задачи']);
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
        echo json_encode(['error' => 'Нет прав на доступ к этой задаче']);
        exit;
    }
}

if ($method === 'GET') {
    $stmt = $pdo->prepare("
        SELECT c.*, u.name as author_name
        FROM comments c
        JOIN users u ON c.user_id = u.id
        WHERE c.task_id = ?
        ORDER BY c.created_at DESC
    ");
    $stmt->execute([$taskId]);
    echo json_encode(['comments' => $stmt->fetchAll()]);
} elseif ($method === 'POST') {
    $body = trim($data['body'] ?? '');
    if ($body === '') {
        http_response_code(400);
        echo json_encode(['error' => 'Введите текст комментария']);
        exit;
    }

    $stmt = $pdo->prepare("INSERT INTO comments (task_id, user_id, body) VALUES (?, ?, ?)");
    $stmt->execute([$taskId, $userId, $body]);
    http_response_code(201);
    echo json_encode(['message' => 'Комментарий добавлен', 'id' => $pdo->lastInsertId()]);
}