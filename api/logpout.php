<?php
session_start();
session_destroy();

header('Content-Type: application/json; charset=utf-8');
echo json_encode(['message' => 'Вы успешно вышли из системы']);