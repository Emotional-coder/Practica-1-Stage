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
    if ($item) $taskId = (int)$item['task_id'];
}

if ($taskId === 0) {
    http_response_code(400);
    echo json_encode(['error' => 'Не указан ID задачи или пункта']);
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
    $stmt = $pdo->prepare("SELECT * FROM checklists WHERE task_id = ? ORDER BY position ASC, id ASC");
    $stmt->execute([$taskId]);
    echo json_encode(['checklists' => $stmt->fetchAll()]);
} elseif ($method === 'POST') {
    $text = trim($data['text'] ?? '');
    if ($text === '') {
        http_response_code(400);
        echo json_encode(['error' => 'Укажите текст пункта']);
        exit;
    }
    $stmt = $pdo->prepare("INSERT INTO checklists (task_id, text) VALUES (?, ?)");
    $stmt->execute([$taskId, $text]);
    http_response_code(201);
    echo json_encode(['message' => 'Пункт добавлен', 'id' => $pdo->lastInsertId()]);
} elseif ($method === 'PATCH') {
    $itemId = (int)($data['id'] ?? 0);
    $isDone = (bool)($data['is_done'] ?? false);
    if ($itemId === 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Не указан ID пункта']);
        exit;
    }
    $stmt = $pdo->prepare("UPDATE checklists SET is_done = ? WHERE id = ?");
    $stmt->execute([$isDone ? 1 : 0, $itemId]);
    echo json_encode(['message' => 'Статус обновлен']);
}