<?php
session_start();
header('Content-Type: application/json; charset=utf-8');

//Проверяем, есть ли активная сессия
if (isset($_SESSION['user_id'])) {
    http_response_code(200);
    echo json_encode([
        'authenticated' => true,
        'user' => [
            'id' => $_SESSION['user_id'],
            'name' => $_SESSION['user_name'],
            'role_id' => $_SESSION['user_role']
        ]
    ]);
} else {
    //Если сессии нет — пользователь не вошел
    http_response_code(401);
    echo json_encode([
        'authenticated' => false,
        'error' => 'Не авторизован'
    ]);
}