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
$data = json_decode(file_get_contents('php://input'), true) ?? [];

$taskId = 0;
if ($method === 'GET') {
    $taskId = (int)($_GET['task_id'] ?? 0);
} elseif ($method === 'POST') {
    $taskId = (int)($data['task_id'] ?? 0);
} elseif ($method === 'PATCH') {
    $itemId = (int)($data['id'] ?? 0);
    $stmt = $pdo->prepare("SELECT task_id FROM checklists WHERE id = ?");
    $stmt->execute([$itemId]);
    $item = $stmt->fetch();
    if ($item) $taskId = $item['task_id'];
}

if ($taskId > 0) {
    $stmt = $pdo->prepare("SELECT 1 FROM tasks t JOIN project_members pm ON t.project_id = pm.project_id WHERE t.id = ? AND pm.user_id = ?");
    $stmt->execute([$taskId, $userId]);
    if (!$stmt->fetch()) {
        http_response_code(403);
        echo json_encode(['error' => 'Нет прав на доступ к этой задаче']);
        exit;
    }
} else {
    http_response_code(400);
    echo json_encode(['error' => 'Не указан ID задачи или пункта']);
    exit;
}

if ($method === 'GET') {
    $stmt = $pdo->prepare("SELECT * FROM checklists WHERE task_id = ? ORDER BY position ASC");
    $stmt->execute([$taskId]);
    echo json_encode(['checklists' => $stmt->fetchAll()]);
} 
elseif ($method === 'POST') {
    $text = trim($data['text'] ?? '');
    if (empty($text)) {
        http_response_code(400);
        echo json_encode(['error' => 'Укажите текст пункта']);
        exit;
    }
    $stmt = $pdo->prepare("INSERT INTO checklists (task_id, text) VALUES (?, ?)");
    $stmt->execute([$taskId, $text]);
    http_response_code(201);
    echo json_encode(['message' => 'Пункт добавлен', 'id' => $pdo->lastInsertId()]);
}
elseif ($method === 'PATCH') {
    $isDone = (bool)($data['is_done'] ?? false);
    $stmt = $pdo->prepare("UPDATE checklists SET is_done = ? WHERE id = ?");
    $stmt->execute([$isDone ? 1 : 0, $data['id']]);
    echo json_encode(['message' => 'Статус обновлен']);
}