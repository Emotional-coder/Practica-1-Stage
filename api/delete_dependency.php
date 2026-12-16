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
$data = json_decode(file_get_contents('php://input'), true) ?? [];

$taskId = (int)($data['task_id'] ?? 0);
$dependsOnId = (int)($data['depends_on_id'] ?? 0);

if ($taskId === 0 || $dependsOnId === 0) {
    http_response_code(400);
    echo json_encode(['error' => 'Не указаны ID задачи и зависимости']);
    exit;
}

try {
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
            echo json_encode(['error' => 'Нет прав на изменение зависимостей']);
            exit;
        }
    }

    $stmt = $pdo->prepare("DELETE FROM task_dependencies WHERE task_id = ? AND depends_on_task_id = ?");
    $stmt->execute([$taskId, $dependsOnId]);

    echo json_encode(['message' => 'Зависимость удалена']);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Ошибка сервера: ' . $e->getMessage()]);
}