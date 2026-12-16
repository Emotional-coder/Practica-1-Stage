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

try {
    if ($userRole === 1) {
        $stmt = $pdo->query("
            SELECT p.id, p.name,
                COUNT(t.id) AS total_tasks,
                SUM(CASE WHEN s.is_final = 1 THEN 1 ELSE 0 END) AS done_tasks,
                SUM(CASE WHEN t.due_date IS NOT NULL AND t.due_date < CURDATE() AND s.is_final = 0 THEN 1 ELSE 0 END) AS overdue_tasks
            FROM projects p
            LEFT JOIN tasks t ON t.project_id = p.id
            LEFT JOIN statuses s ON t.status_id = s.id
            GROUP BY p.id, p.name
            ORDER BY p.name
        ");
        $projects = $stmt->fetchAll();

        $stmt = $pdo->query("SELECT COALESCE(SUM(minutes), 0) AS total_minutes FROM time_entries");
        $timeRow = $stmt->fetch();
    } else {
        $stmt = $pdo->prepare("
            SELECT p.id, p.name,
                COUNT(t.id) AS total_tasks,
                SUM(CASE WHEN s.is_final = 1 THEN 1 ELSE 0 END) AS done_tasks,
                SUM(CASE WHEN t.due_date IS NOT NULL AND t.due_date < CURDATE() AND s.is_final = 0 THEN 1 ELSE 0 END) AS overdue_tasks
            FROM projects p
            JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
            LEFT JOIN tasks t ON t.project_id = p.id
            LEFT JOIN statuses s ON t.status_id = s.id
            GROUP BY p.id, p.name
            ORDER BY p.name
        ");
        $stmt->execute([$userId]);
        $projects = $stmt->fetchAll();

        $stmt = $pdo->prepare("
            SELECT COALESCE(SUM(te.minutes), 0) AS total_minutes
            FROM time_entries te
            JOIN tasks t ON t.id = te.task_id
            JOIN project_members pm ON pm.project_id = t.project_id AND pm.user_id = ?
        ");
        $stmt->execute([$userId]);
        $timeRow = $stmt->fetch();
    }

    $totalTasks = 0;
    $doneTasks = 0;
    $overdueTasks = 0;

    foreach ($projects as $p) {
        $totalTasks += (int)$p['total_tasks'];
        $doneTasks += (int)$p['done_tasks'];
        $overdueTasks += (int)$p['overdue_tasks'];
    }

    echo json_encode([
        'summary' => [
            'projects_count' => count($projects),
            'total_tasks' => $totalTasks,
            'done_tasks' => $doneTasks,
            'overdue_tasks' => $overdueTasks,
            'total_minutes' => (int)($timeRow['total_minutes'] ?? 0)
        ],
        'projects' => $projects
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Ошибка сервера: ' . $e->getMessage()]);
}