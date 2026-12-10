<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
require 'db.php';

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Доступ запрещен']);
    exit;
}

$userId = $_SESSION['user_id'];
$method = $_SERVER['REQUEST_METHOD'];

$taskId = 0;
if ($method === 'GET') {
    $taskId = (int)($_GET['task_id'] ?? 0);
} elseif ($method === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    $taskId = (int)($data['task_id'] ?? 0);
}

if ($taskId > 0) {
    $stmt = $pdo->prepare("SELECT 1 FROM tasks t JOIN project_members pm ON t.project_id = pm.project_id WHERE t.id = ? AND pm.user_id = ?");
    $stmt->execute([$taskId, $userId]);
    if (!$stmt->fetch()) {
        http_response_code(403);
        echo json_encode(['error' => 'Нет прав на доступ к этой задаче']);
        exit;
    }
}

if ($method === 'GET') {
    if ($taskId === 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Не указан ID задачи']);
        exit;
    }
    $stmt = $pdo->prepare("SELECT c.*, u.name as author_name FROM comments c JOIN users u ON c.user_id = u.id WHERE c.task_id = ? ORDER BY c.created_at DESC");
    $stmt->execute([$taskId]);
    echo json_encode(['comments' => $stmt->fetchAll()]);
} 
elseif ($method === 'POST') {
    $body = trim($data['body'] ?? '');
    if ($taskId === 0 || empty($body)) {
        http_response_code(400);
        echo json_encode(['error' => 'Укажите ID задачи и текст комментария']);
        exit;
    }
    $stmt = $pdo->prepare("INSERT INTO comments (task_id, user_id, body) VALUES (?, ?, ?)");
    $stmt->execute([$taskId, $userId, $body]);
    http_response_code(201);
    echo json_encode(['message' => 'Комментарий добавлен', 'id' => $pdo->lastInsertId()]);
}