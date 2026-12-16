<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
require 'db.php';

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Доступ запрещен']);
    exit;
}

if ((int)($_SESSION['user_role'] ?? 3) !== 1) {
    http_response_code(403);
    echo json_encode(['error' => 'Только администратор может управлять пользователями']);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $stmt = $pdo->query("
        SELECT u.id, u.name, u.email, u.role_id, r.name AS role_name, u.is_active, u.created_at
        FROM users u
        JOIN roles r ON r.id = u.role_id
        ORDER BY u.id ASC
    ");
    $users = $stmt->fetchAll();

    $roles = $pdo->query("SELECT id, name, description FROM roles ORDER BY id ASC")->fetchAll();

    echo json_encode(['users' => $users, 'roles' => $roles]);
    exit;
}

if ($method === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true) ?? [];
    $targetId = (int)($data['user_id'] ?? 0);
    $roleId = (int)($data['role_id'] ?? 0);
    $isActive = isset($data['is_active']) ? (int)(bool)$data['is_active'] : null;

    if ($targetId === 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Не указан user_id']);
        exit;
    }

    if ($targetId === (int)$_SESSION['user_id'] && $roleId && $roleId !== 1) {
        http_response_code(400);
        echo json_encode(['error' => 'Нельзя снять роль администратора с самого себя']);
        exit;
    }

    $fields = [];
    $params = [];

    if ($roleId > 0) {
        $fields[] = "role_id = ?";
        $params[] = $roleId;
    }
    if ($isActive !== null) {
        $fields[] = "is_active = ?";
        $params[] = $isActive;
    }

    if (count($fields) === 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Нет данных для обновления']);
        exit;
    }

    $params[] = $targetId;
    $sql = "UPDATE users SET " . implode(', ', $fields) . " WHERE id = ?";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    echo json_encode(['message' => 'Пользователь обновлен']);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Метод не поддерживается']);