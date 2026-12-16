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

if ($method === 'GET') {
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

    $stmt = $pdo->prepare("
        SELECT u.id, u.name, u.email, pm.role_in_project
        FROM project_members pm
        JOIN users u ON u.id = pm.user_id
        WHERE pm.project_id = ?
        ORDER BY u.name
    ");
    $stmt->execute([$projectId]);
    echo json_encode(['members' => $stmt->fetchAll()]);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true) ?? [];
$projectId = (int)($data['project_id'] ?? 0);

if ($projectId === 0) {
    http_response_code(400);
    echo json_encode(['error' => 'Не указан project_id']);
    exit;
}

$stmt = $pdo->prepare("SELECT role_in_project FROM project_members WHERE project_id = ? AND user_id = ?");
$stmt->execute([$projectId, $userId]);
$myMembership = $stmt->fetch();
$isManager = $myMembership && $myMembership['role_in_project'] === 'manager';
$isAdmin = ($userRole === 1);

if (!$isManager && !$isAdmin) {
    http_response_code(403);
    echo json_encode(['error' => 'Только руководитель проекта или администратор может управлять участниками']);
    exit;
}

if ($method === 'POST') {
    $targetUserId = (int)($data['user_id'] ?? 0);
    $email = trim($data['email'] ?? '');

    if ($targetUserId === 0 && $email !== '') {
        $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
        $stmt->execute([$email]);
        $u = $stmt->fetch();
        if (!$u) {
            http_response_code(404);
            echo json_encode(['error' => 'Пользователь с таким email не найден']);
            exit;
        }
        $targetUserId = (int)$u['id'];
    }

    if ($targetUserId === 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Укажите user_id или email']);
        exit;
    }

    $stmt = $pdo->prepare("SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?");
    $stmt->execute([$projectId, $targetUserId]);
    if ($stmt->fetch()) {
        http_response_code(409);
        echo json_encode(['error' => 'Пользователь уже участник проекта']);
        exit;
    }

    $stmt = $pdo->prepare("INSERT INTO project_members (project_id, user_id, role_in_project) VALUES (?, ?, 'member')");
    $stmt->execute([$projectId, $targetUserId]);

    http_response_code(201);
    echo json_encode(['message' => 'Участник добавлен']);
    exit;
}

if ($method === 'DELETE') {
    $targetUserId = (int)($data['user_id'] ?? 0);
    if ($targetUserId === 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Не указан user_id']);
        exit;
    }

    $stmt = $pdo->prepare("SELECT owner_id FROM projects WHERE id = ?");
    $stmt->execute([$projectId]);
    $project = $stmt->fetch();
    if ($project && (int)$project['owner_id'] === $targetUserId) {
        http_response_code(400);
        echo json_encode(['error' => 'Нельзя удалить владельца проекта']);
        exit;
    }

    $stmt = $pdo->prepare("DELETE FROM project_members WHERE project_id = ? AND user_id = ?");
    $stmt->execute([$projectId, $targetUserId]);

    echo json_encode(['message' => 'Участник удален']);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Метод не поддерживается']);