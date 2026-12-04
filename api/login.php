<?php
session_start();

header('Content-Type: application/json; charset=utf-8');
require 'db.php';

$data = json_decode(file_get_contents('php://input'), true);
if (!$data) {
    $data = $_POST;
}

$email = trim($data['email'] ?? '');
$password = $data['password'] ?? '';

if (empty($email) || empty($password)) {
    http_response_code(400);
    echo json_encode(['error' => 'Введите e-mail и пароль']);
    exit;
}

try {
    //Ищем пользователя по e-mail
    $stmt = $pdo->prepare("SELECT id, name, email, password_hash, role_id FROM users WHERE email = ?");
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    //Если пользователь найден, проверяется пароль
    if ($user && password_verify($password, $user['password_hash'])) {
        
        //Сохраняем данные в сессию
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['user_name'] = $user['name'];
        $_SESSION['user_role'] = $user['role_id'];

        //Возвращается успешный ответ
        http_response_code(200);
        echo json_encode([
            'message' => 'Успешный вход',
            'user' => [
                'id' => $user['id'],
                'name' => $user['name'],
                'email' => $user['email'],
                'role_id' => $user['role_id']
            ]
        ]);
    } else {
        //Если пароль не совпал или пользователь не найден
        http_response_code(401); 
        echo json_encode(['error' => 'Неверный e-mail или пароль']);
    }

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Ошибка сервера: ' . $e->getMessage()]);
}