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
$data = json_decode(file_get_contents('php://input'), true);

$taskId = (int)($data['task_id'] ?? 0);
$title = trim($data['title'] ?? '');
$description = trim($data['description'] ?? '');
$priority = $data['priority'] ?? 'medium';

if ($taskId === 0 || empty($title)) {
    http_response_code(400);
    echo json_encode(['error' => 'Не указан ID задачи или пустое название']);
    exit;
}

try {
    $stmt = $pdo->prepare("
        SELECT t.project_id 
        FROM tasks t 
        JOIN project_members pm ON t.project_id = pm.project_id 
        WHERE t.id = ? AND pm.user_id = ?
    ");
    $stmt->execute([$taskId, $userId]);
    $task = $stmt->fetch();

    if (!$task) {
        http_response_code(403);
        echo json_encode(['error' => 'Нет прав на редактирование этой задачи']);
        exit;
    }

    $stmt = $pdo->prepare("UPDATE tasks SET title = ?, description = ?, priority = ? WHERE id = ?");
    $stmt->execute([$title, $description, $priority, $taskId]);

    $stmt = $pdo->prepare("INSERT INTO task_history (task_id, user_id, action) VALUES (?, ?, 'Обновил данные задачи')");
    $stmt->execute([$taskId, $userId]);

    echo json_encode(['message' => 'Задача успешно обновлена']);

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Ошибка сервера: ' . $e->getMessage()]);
}