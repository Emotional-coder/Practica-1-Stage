<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
require 'db.php';

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Доступ запрещен']);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $taskId = (int)($_GET['task_id'] ?? 0);
    if ($taskId === 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Не указан ID задачи']);
        exit;
    }
    
    $stmt = $pdo->prepare("SELECT * FROM checklists WHERE task_id = ? ORDER BY position ASC");
    $stmt->execute([$taskId]);
    echo json_encode(['checklists' => $stmt->fetchAll()]);
} 
elseif ($method === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    $taskId = (int)($data['task_id'] ?? 0);
    $text = trim($data['text'] ?? '');

    if ($taskId === 0 || empty($text)) {
        http_response_code(400);
        echo json_encode(['error' => 'Укажите ID задачи и текст пункта']);
        exit;
    }

    $stmt = $pdo->prepare("INSERT INTO checklists (task_id, text) VALUES (?, ?)");
    $stmt->execute([$taskId, $text]);
    
    http_response_code(201);
    echo json_encode(['message' => 'Пункт добавлен', 'id' => $pdo->lastInsertId()]);
}
elseif ($method === 'PATCH') {
    //Отметить пункт выполненным или невыполненным
    $data = json_decode(file_get_contents('php://input'), true);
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