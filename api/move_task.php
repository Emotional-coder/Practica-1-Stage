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
$newStatusId = (int)($data['status_id'] ?? 0);
$newPosition = (int)($data['position'] ?? 1);

if ($taskId === 0 || $newStatusId === 0) {
    http_response_code(400);
    echo json_encode(['error' => 'Не указан ID задачи или статус']);
    exit;
}

try {
    $pdo->beginTransaction();

    $stmt = $pdo->prepare("SELECT project_id, status_id FROM tasks WHERE id = ?");
    $stmt->execute([$taskId]);
    $task = $stmt->fetch();

    if (!$task) throw new Exception('Задача не найдена');

    if ($userRole !== 1) {
        $stmt = $pdo->prepare("SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?");
        $stmt->execute([$task['project_id'], $userId]);
        if (!$stmt->fetch()) throw new Exception('Нет прав на изменение этой задачи');
    }

    $stmt = $pdo->prepare("SELECT project_id, is_final FROM statuses WHERE id = ?");
    $stmt->execute([$newStatusId]);
    $newStatus = $stmt->fetch();

    if (!$newStatus || (int)$newStatus['project_id'] !== (int)$task['project_id']) {
        throw new Exception('Выбранная колонка принадлежит другому проекту');
    }

    if ((int)$newStatus['is_final'] === 1) {
        $stmt = $pdo->prepare("
            SELECT t.title FROM task_dependencies td
            JOIN tasks t ON td.depends_on_task_id = t.id
            JOIN statuses s ON t.status_id = s.id
            WHERE td.task_id = ? AND s.is_final = 0
        ");
        $stmt->execute([$taskId]);
        $unfinishedDeps = $stmt->fetchAll();

        if (count($unfinishedDeps) > 0) {
            throw new Exception('Нельзя завершить задачу. Сначала выполните: ' . $unfinishedDeps[0]['title']);
        }
    }

    $stmt = $pdo->prepare("UPDATE tasks SET status_id = ?, position = ? WHERE id = ?");
    $stmt->execute([$newStatusId, $newPosition, $taskId]);

    $stmt = $pdo->prepare("INSERT INTO task_history (task_id, user_id, action) VALUES (?, ?, 'Переместил задачу')");
    $stmt->execute([$taskId, $userId]);

    $pdo->commit();
    echo json_encode(['message' => 'Задача перемещена']);

} catch (Exception $e) {
    $pdo->rollBack();
    http_response_code(400);
    echo json_encode(['error' => $e->getMessage()]);
}