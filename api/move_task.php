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
    $stmt = $pdo->prepare("SELECT project_id FROM tasks WHERE id = ?");
    $stmt->execute([$taskId]);
    $row = $stmt->fetch();
    if (!$row) throw new Exception('Задача не найдена');
    $projectId = (int)$row['project_id'];
    $stmt = $pdo->prepare("
        SELECT id, project_id, status_id, position
        FROM tasks
        WHERE project_id = ?
        ORDER BY id
        FOR UPDATE
    ");
    $stmt->execute([$projectId]);
    $allTasks = $stmt->fetchAll();

    if (count($allTasks) === 0) throw new Exception('Задача не найдена');

    $cols = [];
    foreach ($allTasks as $r) {
        $cols[(int)$r['status_id']][] = $r;
    }
    foreach ($cols as $statusId => &$list) {
        usort($list, function ($a, $b) {
            $pa = (int)$a['position'];
            $pb = (int)$b['position'];
            if ($pa !== $pb) return $pa <=> $pb;
            return (int)$a['id'] <=> (int)$b['id'];
        });
        $cols[$statusId] = array_map(fn($r) => (int)$r['id'], $list);
    }
    unset($list);

    $oldStatus = null;
    foreach ($cols as $statusId => $ids) {
        if (in_array($taskId, $ids, true)) {
            $oldStatus = (int)$statusId;
            break;
        }
    }
    if ($oldStatus === null) throw new Exception('Задача не найдена');

    if ($userRole !== 1) {
        $stmt = $pdo->prepare("SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?");
        $stmt->execute([$projectId, $userId]);
        if (!$stmt->fetch()) {
            throw new Exception('Нет прав на изменение этой задачи');
        }
    }

    $stmt = $pdo->prepare("SELECT id, project_id, is_final FROM statuses WHERE id = ?");
    $stmt->execute([$newStatusId]);
    $newStatus = $stmt->fetch();

    if (!$newStatus || (int)$newStatus['project_id'] !== $projectId) {
        throw new Exception('Выбранная колонка принадлежит другому проекту');
    }

    if ((int)$newStatus['is_final'] === 1) {
        $stmt = $pdo->prepare("
            SELECT t.title
            FROM task_dependencies td
            JOIN tasks t ON t.id = td.depends_on_task_id
            JOIN statuses s ON s.id = t.status_id
            WHERE td.task_id = ? AND s.is_final = 0
        ");
        $stmt->execute([$taskId]);
        $unfinished = $stmt->fetchAll();

        if (count($unfinished) > 0) {
            throw new Exception('Нельзя завершить задачу. Сначала выполните: ' . $unfinished[0]['title']);
        }
    }

    $cols[$oldStatus] = array_values(array_filter($cols[$oldStatus], fn($id) => $id !== $taskId));

    $newCol = $cols[$newStatusId] ?? [];
    $posIndex = max(0, min($newPosition - 1, count($newCol)));
    array_splice($newCol, $posIndex, 0, [$taskId]);
    $cols[$newStatusId] = $newCol;

    // Обновляем статус задачи
    $stmt = $pdo->prepare("UPDATE tasks SET status_id = ? WHERE id = ?");
    $stmt->execute([$newStatusId, $taskId]);

    // Пересчитываем позиции 1..N во всех колонках проекта
    $upd = $pdo->prepare("UPDATE tasks SET position = ? WHERE id = ?");
    foreach ($cols as $statusId => $ids) {
        $pos = 1;
        foreach ($ids as $id) {
            $upd->execute([$pos, $id]);
            $pos++;
        }
    }

    $stmt = $pdo->prepare("INSERT INTO task_history (task_id, user_id, action) VALUES (?, ?, 'Переместил задачу')");
    $stmt->execute([$taskId, $userId]);

    $pdo->commit();
    echo json_encode(['message' => 'Задача перемещена']);

} catch (Exception $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(400);
    echo json_encode(['error' => $e->getMessage()]);
}