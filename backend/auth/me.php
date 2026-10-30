
<?php
require_once __DIR__ . "/session.php";
require_once __DIR__ . "/../config/database.php";

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ"
    ]);
}

if (
    empty($_SESSION["user_id"]) ||
    ($_SESSION["role"] ?? "") !== "tenant"
) {
    sendResponse(401, [
        "success" => false,
        "message" => "Bạn chưa đăng nhập"
    ]);
}

try {
    $sql = "SELECT
                u.user_id,
                u.username,
                u.full_name,
                u.email,
                u.role,
                u.status,
                t.tenant_id
            FROM users AS u
            INNER JOIN tenants AS t
                ON u.user_id = t.user_id
            WHERE u.user_id = :user_id
                AND u.role = 'tenant'
                AND u.status = 'active'
            LIMIT 1";

    $stmt = $conn->prepare($sql);

    $stmt->execute([
        ":user_id" => $_SESSION["user_id"]
    ]);

    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user) {
        $_SESSION = [];

        sendResponse(401, [
            "success" => false,
            "message" => "Phiên đăng nhập không còn hợp lệ"
        ]);
    }

    sendResponse(200, [
        "success" => true,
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
        "message" => "Không thể kiểm tra đăng nhập"
    ]);
}
?>
