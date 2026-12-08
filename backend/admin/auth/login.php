<?php
require_once __DIR__ . "/session.php";
require_once __DIR__ . "/../../config/database.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ",
    ]);
}

$data = json_decode(file_get_contents("php://input"), true);

if (!is_array($data)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Dữ liệu không hợp lệ",
    ]);
}

$username = trim((string)($data["username"] ?? ""));
$password = (string)($data["password"] ?? "");

if (
    $username === "" ||
    $password === "" ||
    strlen($username) > 100 ||
    strlen($password) > 1024
) {
    sendResponse(400, [
        "success" => false,
        "message" => "Vui lòng nhập đầy đủ tài khoản và mật khẩu",
    ]);
}

try {
    $sql = "SELECT
                user_id,
                username,
                password,
                full_name,
                email,
                phone,
                role,
                status
            FROM users
            WHERE username = :username
                OR email = :email
            LIMIT 1";

    $stmt = $conn->prepare($sql);
    $stmt->execute([
        ":username" => $username,
        ":email" => $username,
    ]);

    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (
        !$user ||
        !password_verify($password, $user["password"])
    ) {
        sendResponse(401, [
            "success" => false,
            "message" => "Tài khoản hoặc mật khẩu không đúng",
        ]);
    }

    if ($user["status"] !== "active") {
        sendResponse(403, [
            "success" => false,
            "message" => "Tài khoản đã bị khóa",
        ]);
    }

    if (!in_array($user["role"], ["admin", "staff"], true)) {
        sendResponse(403, [
            "success" => false,
            "message" => "Tài khoản người thuê không thể đăng nhập trang quản trị",
        ]);
    }

    session_regenerate_id(true);

    unset($_SESSION["tenant_id"]);
    $_SESSION["user_id"] = (int)$user["user_id"];
    $_SESSION["role"] = $user["role"];

    sendResponse(200, [
        "success" => true,
        "message" => "Đăng nhập quản trị thành công",
        "data" => [
            "user_id" => (int)$user["user_id"],
            "username" => $user["username"],
            "full_name" => $user["full_name"],
            "email" => $user["email"],
            "phone" => $user["phone"],
            "role" => $user["role"],
        ],
    ]);
} catch (PDOException $e) {
    error_log("Admin login failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Có lỗi xảy ra khi đăng nhập quản trị",
    ]);
}
?>
