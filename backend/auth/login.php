
<?php
require_once __DIR__ . "/session.php";
require_once __DIR__ . "/../config/database.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ"
    ]);
}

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
$password = (string)($data["password"] ?? "");

if (
    $username === "" ||
    $password === "" ||
    strlen($username) > 100 ||
    strlen($password) > 1024
) {
    sendResponse(400, [
        "success" => false,
        "message" => "Vui lòng nhập tài khoản và mật khẩu hợp lệ"
    ]);
}

try {
    $sql = "SELECT
                u.user_id,
                u.username,
                u.password,
                u.full_name,
                u.email,
                u.role,
                u.status,
                t.tenant_id
            FROM users AS u
            LEFT JOIN tenants AS t
                ON u.user_id = t.user_id
            WHERE u.username = :username
                OR u.email = :email
            LIMIT 1";

    $stmt = $conn->prepare($sql);

    $stmt->execute([
        ":username" => $username,
        ":email" => $username
    ]);

    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (
        !$user ||
        $user["status"] !== "active" ||
        $user["role"] !== "tenant" ||
        $user["tenant_id"] === null ||
        !password_verify($password, $user["password"])
    ) {
        sendResponse(401, [
            "success" => false,
            "message" => "Tài khoản hoặc mật khẩu không đúng, hoặc tài khoản chưa được kích hoạt"
        ]);
    }

    session_regenerate_id(true);

    $_SESSION["user_id"] = (int)$user["user_id"];
    $_SESSION["tenant_id"] = (int)$user["tenant_id"];
    $_SESSION["role"] = "tenant";

    sendResponse(200, [
        "success" => true,
        "message" => "Đăng nhập thành công",
        "data" => [
            "user_id" => (int)$user["user_id"],
            "tenant_id" => (int)$user["tenant_id"],
            "username" => $user["username"],
            "full_name" => $user["full_name"],
            "email" => $user["email"],
            "role" => $user["role"]
        ]
    ]);

} catch (PDOException $e) {
    error_log($e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Có lỗi khi đăng nhập"
    ]);
}
?>
