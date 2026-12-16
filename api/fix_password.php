<?php
require 'db.php';

$accounts = [
    'alexey@example.com' => ['role_id' => 1, 'name' => 'Алексей Кузнецов'],
    'ivan@example.com'   => ['role_id' => 2, 'name' => 'Иван Петров'],
    'maria@example.com'  => ['role_id' => 3, 'name' => 'Мария Соколова'],
];

$hash = password_hash('password', PASSWORD_DEFAULT);

foreach ($accounts as $email => $info) {
    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if ($user) {
        $stmt = $pdo->prepare("UPDATE users SET role_id = ?, name = ?, password_hash = ?, is_active = 1 WHERE email = ?");
        $stmt->execute([$info['role_id'], $info['name'], $hash, $email]);
        echo "Обновлён: $email<br>";
    } else {
        $stmt = $pdo->prepare("INSERT INTO users (role_id, name, email, password_hash, is_active) VALUES (?, ?, ?, ?, 1)");
        $stmt->execute([$info['role_id'], $info['name'], $email, $hash]);
        echo "Создан: $email<br>";
    }
}

echo "<h3>Готово! Пароль у всех: password</h3>";