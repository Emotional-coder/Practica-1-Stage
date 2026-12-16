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
$projectId = (int)($_GET['project_id'] ?? 0);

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
        echo json_encode(['error' => 'Нет доступа к проекту']);
        exit;
    }
}

$stmt = $pdo->prepare("SELECT id, name, position, is_final FROM statuses WHERE project_id = ? ORDER BY position ASC");
$stmt->execute([$projectId]);

echo json_encode(['statuses' => $stmt->fetchAll()]);