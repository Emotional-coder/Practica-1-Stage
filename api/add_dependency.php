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
    echo json_encode(['error' => 'Укажите ID задачи и ID предшественника']);
    exit;
}

if ($taskId === $dependsOnId) {
    http_response_code(400);
    echo json_encode(['error' => 'Задача не может зависеть от самой себя']);
    exit;
}

function createsCycle(PDO $pdo, int $currentId, int $targetId, array $visited = []): bool {
    if ($currentId === $targetId) return true;
    if (in_array($currentId, $visited, true)) return false;
    $visited[] = $currentId;

    $stmt = $pdo->prepare("SELECT depends_on_task_id FROM task_dependencies WHERE task_id = ?");
    $stmt->execute([$currentId]);
    foreach ($stmt->fetchAll() as $dep) {
        if (createsCycle($pdo, (int)$dep['depends_on_task_id'], $targetId, $visited)) return true;
    }
    return false;
}

try {
    $stmt = $pdo->prepare("SELECT id, project_id FROM tasks WHERE id IN (?, ?)");
    $stmt->execute([$taskId, $dependsOnId]);
    $tasks = $stmt->fetchAll();

    if (count($tasks) !== 2) {
        http_response_code(404);
        echo json_encode(['error' => 'Одна из задач не найдена']);
        exit;
    }

    $projectId1 = (int)$tasks[0]['project_id'];
    $projectId2 = (int)$tasks[1]['project_id'];

    if ($projectId1 !== $projectId2) {
        http_response_code(400);
        echo json_encode(['error' => 'Задачи должны находиться в одном проекте']);
        exit;
    }

    if ($userRole !== 1) {
        $stmt = $pdo->prepare("SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?");
        $stmt->execute([$projectId1, $userId]);
        if (!$stmt->fetch()) {
            http_response_code(403);
            echo json_encode(['error' => 'Нет прав на изменение зависимостей в этом проекте']);
            exit;
        }
    }

    if (createsCycle($pdo, $dependsOnId, $taskId)) {
        http_response_code(409);
        echo json_encode(['error' => 'Ошибка: добавление этой зависимости создаст цикл']);
        exit;
    }

    $stmt = $pdo->prepare("SELECT 1 FROM task_dependencies WHERE task_id = ? AND depends_on_task_id = ?");
    $stmt->execute([$taskId, $dependsOnId]);
    if ($stmt->fetch()) {
        http_response_code(409);
        echo json_encode(['error' => 'Такая зависимость уже существует']);
        exit;
    }

    $stmt = $pdo->prepare("INSERT INTO task_dependencies (task_id, depends_on_task_id) VALUES (?, ?)");
    $stmt->execute([$taskId, $dependsOnId]);

    http_response_code(201);
    echo json_encode(['message' => 'Зависимость успешно добавлена']);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Ошибка сервера: ' . $e->getMessage()]);
}