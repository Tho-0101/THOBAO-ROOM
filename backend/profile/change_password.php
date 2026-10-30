
<?php

/* CHANGE TENANT PASSWORD */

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

$currentPassword = (string)(
    $data["current_password"] ?? ""
);

$newPassword = (string)(
    $data["new_password"] ?? ""
);

$confirmPassword = (string)(
    $data["confirm_password"] ?? ""
);

/* VALIDATE */

if ($currentPassword === "") {
    sendResponse(400, [
        "success" => false,
        "message" => "Vui lòng nhập mật khẩu hiện tại"
    ]);
}

if (
    strlen($newPassword) < 8 ||
    strlen($newPassword) > 72
) {
    sendResponse(400, [
        "success" => false,
        "message" => "Mật khẩu mới phải dài từ 8 đến 72 byte"
    ]);
}

if ($newPassword !== $confirmPassword) {
    sendResponse(400, [
        "success" => false,
        "message" => "Xác nhận mật khẩu không khớp"
    ]);
}

/* VERIFY AND UPDATE */

try {
    $userId = (int)$_SESSION["user_id"];

    $stmt = $conn->prepare("
        SELECT user_id, password
        FROM users
        WHERE user_id = :user_id
          AND role = 'tenant'
          AND status = 'active'
        LIMIT 1
    ");

    $stmt->execute([
        ":user_id" => $userId
    ]);

    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user) {
        sendResponse(403, [
            "success" => false,
            "message" => "Tài khoản không hợp lệ"
        ]);
    }

    /* VERIFY CURRENT PASSWORD */

    if (
        !password_verify(
            $currentPassword,
            $user["password"]
        )
    ) {
        sendResponse(400, [
            "success" => false,
            "message" => "Mật khẩu hiện tại không đúng"
        ]);
    }

    if (
        password_verify(
            $newPassword,
            $user["password"]
        )
    ) {
        sendResponse(400, [
            "success" => false,
            "message" => "Mật khẩu mới phải khác mật khẩu hiện tại"
        ]);
    }

    /* HASH NEW PASSWORD */

    $hashedPassword = password_hash(
        $newPassword,
        PASSWORD_DEFAULT
    );

    /* SAVE PASSWORD */

    $updateStmt = $conn->prepare("
        UPDATE users
        SET password = :password
        WHERE user_id = :user_id
          AND role = 'tenant'
          AND status = 'active'
    ");

    $updateStmt->execute([
        ":password" => $hashedPassword,
        ":user_id" => $userId
    ]);

    sendResponse(200, [
        "success" => true,
        "message" => "Đổi mật khẩu thành công"
    ]);

} catch (Throwable $e) {
    error_log($e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể đổi mật khẩu"
    ]);
}
