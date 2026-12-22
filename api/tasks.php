<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
require 'db.php';

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Доступ запрещен. Войдите в систему.']);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];
$userId = (int)$_SESSION['user_id'];
$userRole = (int)($_SESSION['user_role'] ?? 3);

if ($method === 'GET') {
    $mine = isset($_GET['mine']) && $_GET['mine'] === '1';
    $projectId = isset($_GET['project_id']) ? (int)$_GET['project_id'] : 0;

    if ($mine) {
        if ($userRole === 1) {
            $sql = "
                SELECT t.*, u.name AS assignee_name, s.name AS status_name, s.position AS status_position, s.is_final, p.name AS project_name
                FROM tasks t
                JOIN statuses s ON t.status_id = s.id
                JOIN projects p ON t.project_id = p.id
                LEFT JOIN users u ON t.assignee_id = u.id
                WHERE t.assignee_id = ?
            ";
            $params = [$userId];
        } else {
            $sql = "
                SELECT t.*, u.name AS assignee_name, s.name AS status_name, s.position AS status_position, s.is_final, p.name AS project_name
                FROM tasks t
                JOIN statuses s ON t.status_id = s.id
                JOIN projects p ON t.project_id = p.id
                JOIN project_members pm ON pm.project_id = t.project_id AND pm.user_id = ?
                LEFT JOIN users u ON t.assignee_id = u.id
                WHERE t.assignee_id = ?
            ";
            $params = [$userId, $userId];
        }

        if ($projectId > 0) {
            $sql .= " AND t.project_id = ?";
            $params[] = $projectId;
        }

        $sql .= " ORDER BY t.due_date IS NULL, t.due_date ASC, t.id DESC";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $tasks = $stmt->fetchAll();
    } else {
        if ($projectId === 0) {
            http_response_code(400);
            echo json_encode(['error' => 'Не указан project_id']);
            exit;
        }

        if ($userRole !== 1) {
            $stmt = $pdo->prepare("SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?");
            $stmt->execute([$projectId, $userId]);
            if (!$stmt->fetch()) {
                http_response_code(403);
                echo json_encode(['error' => 'У вас нет доступа к этому проекту']);
                exit;
            }
        }

        $stmt = $pdo->prepare("
            SELECT t.*, u.name AS assignee_name, s.name AS status_name, s.position AS status_position, s.is_final, p.name AS project_name
            FROM tasks t
            LEFT JOIN users u ON t.assignee_id = u.id
            JOIN statuses s ON t.status_id = s.id
            JOIN projects p ON t.project_id = p.id
            WHERE t.project_id = ?
            ORDER BY s.position ASC, t.position ASC, t.id ASC
        ");
        $stmt->execute([$projectId]);
        $tasks = $stmt->fetchAll();
    }

    if (count($tasks) > 0) {
        $ids = array_map(fn($t) => (int)$t['id'], $tasks);
        $placeholders = implode(',', array_fill(0, count($ids), '?'));

        $sqlDeps = "
            SELECT td.task_id, td.depends_on_task_id AS id, dt.title, ds.is_final
            FROM task_dependencies td
            JOIN tasks dt ON dt.id = td.depends_on_task_id
            JOIN statuses ds ON ds.id = dt.status_id
            WHERE td.task_id IN ($placeholders)
        ";
        $stmt = $pdo->prepare($sqlDeps);
        $stmt->execute($ids);
        $depsRows = $stmt->fetchAll();

        $depsMap = [];
        foreach ($depsRows as $row) {
            $depsMap[(int)$row['task_id']][] = [
                'id' => (int)$row['id'],
                'title' => $row['title'],
                'is_final' => (int)$row['is_final']
            ];
        }

        foreach ($tasks as &$task) {
            $deps = $depsMap[(int)$task['id']] ?? [];
            $task['dependencies'] = $deps;

            $blocked = false;
            foreach ($deps as $dep) {
                if ((int)$dep['is_final'] === 0) {
                    $blocked = true;
                    break;
                }
            }
            $task['is_blocked'] = $blocked;
        }
        unset($task);
    }

    echo json_encode(['tasks' => $tasks]);
    exit;
}

if ($method === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true) ?? [];
    $projectId = (int)($data['project_id'] ?? 0);
    $title = trim($data['title'] ?? '');
    $description = trim($data['description'] ?? '');
    $assigneeId = !empty($data['assignee_id']) ? (int)$data['assignee_id'] : null;
    $priority = $data['priority'] ?? 'medium';
    $dueDate = !empty($data['due_date']) ? $data['due_date'] : null;

    if ($projectId === 0 || $title === '') {
        http_response_code(400);
        echo json_encode(['error' => 'ID проекта и название задачи обязательны']);
        exit;
    }

    if ($userRole !== 1) {
        $stmt = $pdo->prepare("SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?");
        $stmt->execute([$projectId, $userId]);
        if (!$stmt->fetch()) {
            http_response_code(403);
            echo json_encode(['error' => 'Нет прав на добавление задач в этот проект']);
            exit;
        }
    }

    if ($assigneeId !== null) {
        $stmt = $pdo->prepare("SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?");
        $stmt->execute([$projectId, $assigneeId]);
        if (!$stmt->fetch()) {
            http_response_code(400);
            echo json_encode(['error' => 'Исполнитель не является участником проекта']);
            exit;
        }
    }

    try {
        $pdo->beginTransaction();

        $stmt = $pdo->prepare("SELECT id FROM statuses WHERE project_id = ? ORDER BY position ASC LIMIT 1");
        $stmt->execute([$projectId]);
        $status = $stmt->fetch();
        if (!$status) throw new Exception('У проекта нет статусов');
        $statusId = (int)$status['id'];

        $stmt = $pdo->prepare("SELECT id FROM statuses WHERE id = ? FOR UPDATE");
        $stmt->execute([$statusId]);

        $stmt = $pdo->prepare("SELECT id FROM tasks WHERE project_id = ? AND status_id = ? ORDER BY position, id FOR UPDATE");
        $stmt->execute([$projectId, $statusId]);
        $existing = $stmt->fetchAll();
        $newPosition = count($existing) + 1;

        $stmt = $pdo->prepare("
            INSERT INTO tasks (project_id, status_id, creator_id, assignee_id, title, description, priority, due_date, position)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([$projectId, $statusId, $userId, $assigneeId, $title, $description, $priority, $dueDate, $newPosition]);
        $taskId = (int)$pdo->lastInsertId();

        $stmt = $pdo->prepare("SELECT id FROM tasks WHERE project_id = ? AND status_id = ? ORDER BY position, id");
        $stmt->execute([$projectId, $statusId]);
        $ids = $stmt->fetchAll();

        $upd = $pdo->prepare("UPDATE tasks SET position = ? WHERE id = ?");
        $pos = 1;
        foreach ($ids as $r) {
            $upd->execute([$pos, (int)$r['id']]);
            $pos++;
        }

        $stmt = $pdo->prepare("INSERT INTO task_history (task_id, user_id, action) VALUES (?, ?, 'Создал задачу')");
        $stmt->execute([$taskId, $userId]);

        $pdo->commit();

        http_response_code(201);
        echo json_encode(['message' => 'Задача успешно создана', 'task_id' => $taskId]);
    } catch (Exception $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        http_response_code(500);
        echo json_encode(['error' => 'Ошибка сервера: ' . $e->getMessage()]);
    }
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Метод не поддерживается']);