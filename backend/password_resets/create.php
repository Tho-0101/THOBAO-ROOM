
<?php

/* CREATE PASSWORD RESET REQUEST */

require_once __DIR__ . "/../auth/session.php";
require_once __DIR__ . "/../config/database.php";

/* CHECK METHOD */

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ"
    ]);
}

/* CHECK CSRF */

$csrfToken = $_SERVER["HTTP_X_CSRF_TOKEN"] ?? "";
$savedToken = $_SESSION["password_reset_csrf"] ?? "";

if (
    $savedToken === "" ||
    !hash_equals($savedToken, $csrfToken)
) {
    sendResponse(403, [
        "success" => false,
        "message" => "Phiên gửi yêu cầu không hợp lệ. Vui lòng tải lại trang."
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

$username = trim((string)($data["username"] ?? ""));
$phone = trim((string)($data["phone"] ?? ""));

/* NORMALIZE PHONE */

function normalizeResetPhone(string $value): string
{
    $digits = preg_replace("/[^0-9]/", "", $value);

    if (
        strlen($digits) === 11 &&
        substr($digits, 0, 2) === "84"
    ) {
        return "0" . substr($digits, 2);
    }

    return $digits;
}

/* GENERIC RESPONSE */

$successResponse = [
    "success" => true,
    "message" =>
        "Nếu thông tin tài khoản và số điện thoại khớp với hồ sơ, yêu cầu sẽ được chuyển đến chủ phòng trọ. Sau khi xác minh, chủ phòng trọ sẽ gửi mật khẩu tạm thời qua tin nhắn đến số điện thoại đã đăng ký."
];

/* VALIDATE INPUT */

if (
    $username === "" ||
    strlen($username) > 50 ||
    strlen($phone) > 30 ||
    !preg_match('/^0[0-9]{9}$/', normalizeResetPhone($phone))
) {
    sendResponse(400, [
        "success" => false,
        "message" =>
            "Vui lòng nhập tên đăng nhập và số điện thoại hợp lệ."
    ]);
}

/* SESSION RATE LIMIT */

$now = time();

$lastAttempt = (int)(
    $_SESSION["password_reset_last_attempt"] ?? 0
);

if ($now - $lastAttempt < 60) {
    sendResponse(200, $successResponse);
}

$_SESSION["password_reset_last_attempt"] = $now;

/* FIND TENANT ACCOUNT */

try {
    $stmt = $conn->prepare("
        SELECT
            user_id,
            phone
        FROM users
        WHERE username = :username
          AND role = 'tenant'
          AND status = 'active'
        LIMIT 1
    ");

    $stmt->execute([
        ":username" => $username
    ]);

    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    /* CHECK REGISTERED PHONE */

    if (
        !$user ||
        empty($user["phone"]) ||
        normalizeResetPhone((string)$user["phone"])
            !== normalizeResetPhone($phone)
    ) {
        sendResponse(200, $successResponse);
    }

    $userId = (int)$user["user_id"];

    /* CHECK PENDING REQUEST */

    $checkStmt = $conn->prepare("
        SELECT reset_id
        FROM password_reset_requests
        WHERE user_id = :user_id
          AND status = 'pending'
        LIMIT 1
    ");

    $checkStmt->execute([
        ":user_id" => $userId
    ]);

    if ($checkStmt->fetch()) {
        sendResponse(200, $successResponse);
    }

    /* SAVE REQUEST */

    $insertStmt = $conn->prepare("
        INSERT INTO password_reset_requests (
            user_id,
            status
        ) VALUES (
            :user_id,
            'pending'
        )
    ");

    $insertStmt->execute([
        ":user_id" => $userId
    ]);

    /* RESPONSE */

    sendResponse(200, $successResponse);

} catch (Throwable $e) {
    error_log($e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" =>
            "Không thể tiếp nhận yêu cầu lúc này. Vui lòng thử lại sau."
    ]);
}
