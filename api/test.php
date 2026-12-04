<?php
require 'db.php';

echo "Успешно подключено к базе данных!<br>";

$stmt = $pdo->query("SELECT id, name, email FROM users");
$users = $stmt->fetchAll();

echo "<h3>Пользователи в базе:</h3>";
echo "<ul>";
foreach ($users as $user) {
    echo "<li>" . $user['name'] . " (" . $user['email'] . ")</li>";
}
echo "</ul>";