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
$dependsOnId = (int)($data['depends_on_id'] ?? 0);

if ($taskId === 0 || $dependsOnId === 0) {
    http_response_code(400);
    echo json_encode(['error' => 'Укажите ID задачи и ID предшественника']);
    exit;
}

if ($taskId === $dependsOnId) {
    http_response_code(400);
    echo json_encode(['error' => 'Задача не может зависеть от самой себя']);
    exit;
}

function createsCycle($pdo, $currentId, $targetId, &$visited = []) {
    if ($currentId === $targetId) return true; 
    if (in_array($currentId, $visited)) return false; 
    $visited[] = $currentId;
    $stmt = $pdo->prepare("SELECT depends_on_task_id FROM task_dependencies WHERE task_id = ?");
    $stmt->execute([$currentId]);
    $deps = $stmt->fetchAll();
    foreach ($deps as $dep) {
        if (createsCycle($pdo, $dep['depends_on_task_id'], $targetId, $visited)) return true;
    }
    return false;
}

try {
    $stmt = $pdo->prepare("SELECT project_id FROM tasks WHERE id IN (?, ?)");
    $stmt->execute([$taskId, $dependsOnId]);
    $tasks = $stmt->fetchAll();
    
    if (count($tasks) !== 2 || $tasks[0]['project_id'] !== $tasks[1]['project_id']) {
        throw new Exception('Задачи должны находиться в одном проекте');
    }

    $projectId = $tasks[0]['project_id'];
    $stmt = $pdo->prepare("SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?");
    $stmt->execute([$projectId, $userId]);
    if (!$stmt->fetch()) {
        throw new Exception('Нет прав на изменение зависимостей в этом проекте');
    }

    if (createsCycle($pdo, $dependsOnId, $taskId)) {
        http_response_code(409);
        echo json_encode(['error' => 'Ошибка: добавление этой зависимости создаст цикл']);
        exit;
    }

    $stmt = $pdo->prepare("INSERT IGNORE INTO task_dependencies (task_id, depends_on_task_id) VALUES (?, ?)");
    $stmt->execute([$taskId, $dependsOnId]);

    http_response_code(201);
    echo json_encode(['message' => 'Зависимость успешно добавлена']);

} catch (Exception $e) {
    http_response_code(400);
    echo json_encode(['error' => $e->getMessage()]);
}