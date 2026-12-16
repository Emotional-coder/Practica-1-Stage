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
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $stmt = $pdo->prepare("
        SELECT u.id, u.name, u.email, u.role_id, r.name AS role_name, u.created_at
        FROM users u
        JOIN roles r ON r.id = u.role_id
        WHERE u.id = ?
    ");
    $stmt->execute([$userId]);
    $user = $stmt->fetch();

    if (!$user) {
        http_response_code(404);
        echo json_encode(['error' => 'Пользователь не найден']);
        exit;
    }

    echo json_encode(['user' => $user]);
    exit;
}

if ($method === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true) ?? [];
    $action = $data['action'] ?? 'update_profile';

    if ($action === 'update_profile') {
        $name = trim($data['name'] ?? '');
        $email = trim($data['email'] ?? '');

        if ($name === '' || $email === '') {
            http_response_code(400);
            echo json_encode(['error' => 'Имя и e-mail обязательны']);
            exit;
        }

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            http_response_code(400);
            echo json_encode(['error' => 'Некорректный e-mail']);
            exit;
        }

        $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ? AND id <> ?");
        $stmt->execute([$email, $userId]);
        if ($stmt->fetch()) {
            http_response_code(409);
            echo json_encode(['error' => 'Этот e-mail уже занят']);
            exit;
        }

        $stmt = $pdo->prepare("UPDATE users SET name = ?, email = ? WHERE id = ?");
        $stmt->execute([$name, $email, $userId]);

        $_SESSION['user_name'] = $name;

        echo json_encode(['message' => 'Профиль обновлен']);
        exit;
    }

    if ($action === 'change_password') {
        $oldPassword = $data['old_password'] ?? '';
        $newPassword = $data['new_password'] ?? '';

        if (strlen($newPassword) < 6) {
            http_response_code(400);
            echo json_encode(['error' => 'Новый пароль должен быть минимум 6 символов']);
            exit;
        }

        $stmt = $pdo->prepare("SELECT password_hash FROM users WHERE id = ?");
        $stmt->execute([$userId]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($oldPassword, $user['password_hash'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Неверный текущий пароль']);
            exit;
        }

        $newHash = password_hash($newPassword, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare("UPDATE users SET password_hash = ? WHERE id = ?");
        $stmt->execute([$newHash, $userId]);

        echo json_encode(['message' => 'Пароль обновлен']);
        exit;
    }

    http_response_code(400);
    echo json_encode(['error' => 'Неизвестное действие']);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Метод не поддерживается']);