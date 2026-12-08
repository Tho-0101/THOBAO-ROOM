<?php
require_once __DIR__ . "/session.php";
require_once __DIR__ . "/../../config/database.php";

/**
 * Verify that the current PHP session belongs to an active admin or staff user.
 *
 * @param PDO $conn Database connection.
 * @param array $allowedRoles Roles permitted to access the endpoint.
 * @return array Authenticated admin/staff user record.
 */
function requireAdminAuth(PDO $conn, array $allowedRoles = ["admin", "staff"]): array
{
    $sessionUserId = $_SESSION["user_id"] ?? null;
    $sessionRole = $_SESSION["role"] ?? "";

    if (empty($sessionUserId)) {
        sendResponse(401, [
            "success" => false,
            "message" => "Bạn chưa đăng nhập trang quản trị",
        ]);
    }

    if (!in_array($sessionRole, ["admin", "staff"], true)) {
        sendResponse(403, [
            "success" => false,
            "message" => "Bạn không có quyền truy cập chức năng quản trị",
        ]);
    }

    try {
        $sql = "SELECT
                    user_id,
                    username,
                    full_name,
                    email,
                    phone,
                    role,
                    status
                FROM users
                WHERE user_id = :user_id
                    AND role IN ('admin', 'staff')
                    AND status = 'active'
                LIMIT 1";

        $stmt = $conn->prepare($sql);
        $stmt->execute([
            ":user_id" => (int)$sessionUserId,
        ]);

        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$user) {
            $_SESSION = [];

            sendResponse(401, [
                "success" => false,
                "message" => "Phiên đăng nhập quản trị không còn hiệu lực",
            ]);
        }

        if (!in_array($user["role"], $allowedRoles, true)) {
            sendResponse(403, [
                "success" => false,
                "message" => "Vai trò hiện tại không có quyền thực hiện thao tác này",
            ]);
        }

        $_SESSION["role"] = $user["role"];

        return [
            "user_id" => (int)$user["user_id"],
            "username" => $user["username"],
            "full_name" => $user["full_name"],
            "email" => $user["email"],
            "phone" => $user["phone"],
            "role" => $user["role"],
            "status" => $user["status"],
        ];
    } catch (PDOException $e) {
        error_log("Admin auth check failed: " . $e->getMessage());

        sendResponse(500, [
            "success" => false,
            "message" => "Không thể xác thực phiên đăng nhập quản trị",
        ]);
    }
}
?>
