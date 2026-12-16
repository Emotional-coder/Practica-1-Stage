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

function checkTaskAccess(PDO $pdo, int $taskId, int $userId, int $userRole): bool {
    $stmt = $pdo->prepare("SELECT project_id FROM tasks WHERE id = ?");
    $stmt->execute([$taskId]);
    $task = $stmt->fetch();
    if (!$task) return false;
    if ($userRole === 1) return true;

    $stmt = $pdo->prepare("SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?");
    $stmt->execute([$task['project_id'], $userId]);
    return (bool)$stmt->fetch();
}

if ($method === 'GET') {
    $taskId = (int)($_GET['task_id'] ?? 0);
    if ($taskId === 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Не указан task_id']);
        exit;
    }

    if (!checkTaskAccess($pdo, $taskId, $userId, $userRole)) {
        http_response_code(403);
        echo json_encode(['error' => 'Нет доступа к задаче']);
        exit;
    }

    $stmt = $pdo->prepare("
        SELECT te.id, te.minutes, te.comment, te.spent_on, u.name AS user_name
        FROM time_entries te
        JOIN users u ON u.id = te.user_id
        WHERE te.task_id = ?
        ORDER BY te.spent_on DESC, te.id DESC
    ");
    $stmt->execute([$taskId]);
    $entries = $stmt->fetchAll();

    $total = 0;
    foreach ($entries as $e) $total += (int)$e['minutes'];

    echo json_encode(['entries' => $entries, 'total_minutes' => $total]);
    exit;
}

if ($method === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true) ?? [];
    $taskId = (int)($data['task_id'] ?? 0);
    $minutes = (int)($data['minutes'] ?? 0);
    $comment = trim($data['comment'] ?? '');
    $spentOn = $data['spent_on'] ?? date('Y-m-d');

    if ($taskId === 0 || $minutes <= 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Укажите задачу и количество минут (> 0)']);
        exit;
    }

    if (!checkTaskAccess($pdo, $taskId, $userId, $userRole)) {
        http_response_code(403);
        echo json_encode(['error' => 'Нет доступа к задаче']);
        exit;
    }

    $stmt = $pdo->prepare("
        INSERT INTO time_entries (task_id, user_id, minutes, comment, spent_on)
        VALUES (?, ?, ?, ?, ?)
    ");
    $stmt->execute([$taskId, $userId, $minutes, $comment ?: null, $spentOn]);

    $stmt = $pdo->prepare("INSERT INTO task_history (task_id, user_id, action) VALUES (?, ?, ?)");
    $stmt->execute([$taskId, $userId, "Внес трудозатраты: {$minutes} мин."]);

    http_response_code(201);
    echo json_encode(['message' => 'Трудозатраты добавлены', 'id' => $pdo->lastInsertId()]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Метод не поддерживается']);