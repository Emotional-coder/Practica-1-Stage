<?php
//Ответ в формате JSON
header('Content-Type: application/json; charset=utf-8');

require 'db.php';

//Получаем данные из запроса
$data = json_decode(file_get_contents('php://input'), true);

//Если данные пришли из обычной HTML-формы
if (!$data) {
    $data = $_POST;
}

$name = trim($data['name'] ?? '');
$email = trim($data['email'] ?? '');
$password = $data['password'] ?? '';

//Валидация данных
if (empty($name) || empty($email) || empty($password)) {
    http_response_code(400);
    echo json_encode(['error' => 'Все поля обязательны для заполнения']);
    exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(['error' => 'Некорректный формат e-mail']);
    exit;
}

if (strlen($password) < 6) {
    http_response_code(400);
    echo json_encode(['error' => 'Пароль должен содержать минимум 6 символов']);
    exit;
}

try {
    //Проверяем, нет ли уже такого пользователя
    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
    $stmt->execute([$email]);
    if ($stmt->fetch()) {
        http_response_code(409); // Conflict
        echo json_encode(['error' => 'Пользователь с таким e-mail уже существует']);
        exit;
    }

    //Хешируем пароль 
    $passwordHash = password_hash($password, PASSWORD_DEFAULT);

    //Сохраняем в базу
    $stmt = $pdo->prepare("INSERT INTO users (name, email, password_hash, role_id) VALUES (?, ?, ?, 3)");
    $stmt->execute([$name, $email, $passwordHash]);

    http_response_code(201); //Created
    echo json_encode([
        'message' => 'Пользователь успешно зарегистрирован',
        'user_id' => $pdo->lastInsertId()
    ]);

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Ошибка сервера: ' . $e->getMessage()]);
}