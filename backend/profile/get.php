
<?php

/* GET TENANT PROFILE */

require_once __DIR__ . "/../auth/session.php";
require_once __DIR__ . "/../config/database.php";

/* CHECK METHOD */

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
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
        "message" => "Vui lòng đăng nhập tài khoản người thuê"
    ]);
}

/* GET PROFILE */

try {
    $userId = (int)$_SESSION["user_id"];

    $sql = "
        SELECT
            user_id,
            username,
            full_name,
            email,
            phone
        FROM users
        WHERE user_id = :user_id
            AND role = 'tenant'
            AND status = 'active'
        LIMIT 1
    ";

    $stmt = $conn->prepare($sql);

    $stmt->execute([
        ":user_id" => $userId
    ]);

    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user) {
        sendResponse(404, [
            "success" => false,
            "message" => "Không tìm thấy tài khoản đang hoạt động"
        ]);
    }

    /* CSRF TOKEN */

    if (empty($_SESSION["profile_csrf"])) {
        $_SESSION["profile_csrf"] =
            bin2hex(random_bytes(32));
    }

    /* RESPONSE */

    sendResponse(200, [
        "success" => true,
        "message" => "Lấy thông tin tài khoản thành công",
        "data" => [
            "user_id" => (int)$user["user_id"],
            "username" => $user["username"],
            "full_name" => $user["full_name"],
            "email" => $user["email"],
            "phone" => $user["phone"]
        ],
        "csrf_token" => $_SESSION["profile_csrf"]
    ]);

} catch (Throwable $e) {
    error_log($e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể tải thông tin tài khoản"
    ]);
}
