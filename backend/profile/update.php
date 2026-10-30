
<?php

/* UPDATE TENANT PROFILE */

require_once __DIR__ . "/../auth/session.php";
require_once __DIR__ . "/../config/database.php";

/* CHECK METHOD */

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ"
    ]);
}

/* CHECK LOGIN */

if (
    empty($_SESSION["user_id"]) ||
    ($_SESSION["role"] ?? "") !== "tenant"
) {
    sendResponse(401, [
        "success" => false,
        "message" => "Vui lòng đăng nhập"
    ]);
}

/* CHECK CSRF */

$csrfToken = $_SERVER["HTTP_X_CSRF_TOKEN"] ?? "";
$savedToken = $_SESSION["profile_csrf"] ?? "";

if (
    $savedToken === "" ||
    !hash_equals($savedToken, $csrfToken)
) {
    sendResponse(403, [
        "success" => false,
        "message" => "Phiên thao tác không hợp lệ. Vui lòng tải lại trang."
    ]);
}

/* READ INPUT */

$data = json_decode(
    file_get_contents("php://input"),
    true
);

if (!is_array($data)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Dữ liệu không hợp lệ"
    ]);
}

$fullName = trim((string)($data["full_name"] ?? ""));
$email = trim((string)($data["email"] ?? ""));
$phone = trim((string)($data["phone"] ?? ""));

/* VALIDATE */

$fullNameLength = function_exists("mb_strlen")
    ? mb_strlen($fullName, "UTF-8")
    : strlen($fullName);

if ($fullNameLength < 2 || $fullNameLength > 100) {
    sendResponse(400, [
        "success" => false,
        "message" => "Họ tên phải có từ 2 đến 100 ký tự"
    ]);
}

if (
    strlen($email) > 100 ||
    !filter_var($email, FILTER_VALIDATE_EMAIL)
) {
    sendResponse(400, [
        "success" => false,
        "message" => "Email không hợp lệ"
    ]);
}

if (
    $phone !== "" &&
    (
        strlen($phone) > 20 ||
        !preg_match('/^\+?[0-9\s.-]{9,20}$/', $phone)
    )
) {
    sendResponse(400, [
        "success" => false,
        "message" => "Số điện thoại không hợp lệ"
    ]);
}

/* UPDATE DATABASE */

try {
    $userId = (int)$_SESSION["user_id"];

    /* CHECK ACTIVE ACCOUNT */

    $accountStmt = $conn->prepare("
        SELECT user_id
        FROM users
        WHERE user_id = :user_id
          AND role = 'tenant'
          AND status = 'active'
        LIMIT 1
    ");

    $accountStmt->execute([
        ":user_id" => $userId
    ]);

    if (!$accountStmt->fetch()) {
        sendResponse(403, [
            "success" => false,
            "message" => "Tài khoản không có quyền cập nhật"
        ]);
    }

    /* CHECK DUPLICATE EMAIL */

    $checkStmt = $conn->prepare("
        SELECT user_id
        FROM users
        WHERE email = :email
          AND user_id <> :user_id
        LIMIT 1
    ");

    $checkStmt->execute([
        ":email" => $email,
        ":user_id" => $userId
    ]);

    if ($checkStmt->fetch()) {
        sendResponse(409, [
            "success" => false,
            "message" => "Email này đã được sử dụng"
        ]);
    }

    /* UPDATE PROFILE */

    $updateStmt = $conn->prepare("
        UPDATE users
        SET
            full_name = :full_name,
            email = :email,
            phone = :phone
        WHERE user_id = :user_id
          AND role = 'tenant'
          AND status = 'active'
    ");

    $updateStmt->execute([
        ":full_name" => $fullName,
        ":email" => $email,
        ":phone" => $phone === "" ? null : $phone,
        ":user_id" => $userId
    ]);

    /* UPDATE SESSION */

    $_SESSION["full_name"] = $fullName;
    $_SESSION["email"] = $email;

    sendResponse(200, [
        "success" => true,
        "message" => "Cập nhật thông tin thành công",
        "data" => [
            "full_name" => $fullName,
            "email" => $email,
            "phone" => $phone === "" ? null : $phone
        ]
    ]);

} catch (PDOException $e) {
    if ($e->getCode() === "23000") {
        sendResponse(409, [
            "success" => false,
            "message" => "Email này đã được sử dụng"
        ]);
    }

    error_log($e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể cập nhật thông tin"
    ]);
}
