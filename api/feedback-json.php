<?php
session_start();
header('Content-Type: application/json');
include("db.php");

$_POST = json_decode(file_get_contents("php://input"), true);

$token = $_POST['csrf_token'] ?? '';

$sessionToken = $_SESSION['csrf_token'] ?? '';
if (empty($token) || empty($sessionToken) || $sessionToken !== $token) {
    echo json_encode(['status' => false, 'message' => 'CSRF 驗證失敗 (可能是 Session 過期)']);
    exit;
}

$name = $_POST['name'] ?? '';
$email = $_POST['email'] ?? '';
$country = $_POST['country'] ?? '';
$interests = $_POST['interests'] ?? '';
$message = $_POST['message'] ?? '';

if (empty($name) || empty($email)) {
    echo json_encode(['status' => false, 'message' => '請填寫姓名與 Email']);
    exit;
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    echo json_encode(['status' => false, 'message' => 'Email 格式不正確']);
    exit;
}

try {
    $stmt = $pdo->prepare('INSERT INTO submissions (name, email, country, interests, message) VALUES (?, ?, ?, ?, ?)');
    $success = $stmt->execute([$name, $email, $country, $interests, $message]);

    if ($success) {
        echo json_encode(['status' => true, 'message' => '成功送出']);
    } else {
        echo json_encode(['status' => false, 'message' => '資料庫寫入失敗']);
    }
} catch (Exception $e) {
    echo json_encode(['status' => false, 'message' => '新增錯誤']);
}