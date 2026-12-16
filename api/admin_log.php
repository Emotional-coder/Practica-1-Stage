<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
require 'db.php';

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Доступ запрещен']);
    exit;
}

$role = (int)($_SESSION['user_role'] ?? 3);
if ($role !== 1 && $role !== 2) {
    http_response_code(403);
    echo json_encode(['error' => 'Доступ только для администратора и руководителей']);
    exit;
}

$stmt = $pdo->query("
    SELECT th.id, th.action, th.created_at, u.name AS user_name, t.title AS task_title, t.id AS task_id
    FROM task_history th
    LEFT JOIN users u ON u.id = th.user_id
    LEFT JOIN tasks t ON t.id = th.task_id
    ORDER BY th.created_at DESC, th.id DESC
    LIMIT 100
");

echo json_encode(['log' => $stmt->fetchAll()]);