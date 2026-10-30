
<?php

/* NOTIFICATION LIST */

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
        "message" => "Vui lòng đăng nhập"
    ]);
}

/* LOAD NOTIFICATIONS */

try {
    $userId = (int)$_SESSION["user_id"];

    $sql = "
        SELECT
            n.noti_id,
            n.title,
            n.content,
            n.target_path,
            n.is_read,
            n.created_at

        FROM notifications AS n

        INNER JOIN users AS u
            ON n.user_id = u.user_id

        WHERE n.user_id = :user_id
            AND u.role = 'tenant'
            AND u.status = 'active'

        ORDER BY
            n.created_at DESC,
            n.noti_id DESC

        LIMIT 100
    ";

    $stmt = $conn->prepare($sql);

    $stmt->execute([
        ":user_id" => $userId
    ]);

    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

    /* ALLOWED INTERNAL ROUTES */

    $allowedPaths = [
        "/tenant",
        "/tenant/contracts",
        "/tenant/invoices",
        "/tenant/repairs",
        "/tenant/notifications"
    ];

    $notifications = [];

    foreach ($rows as $row) {
        $path = $row["target_path"];

        if (!in_array($path, $allowedPaths, true)) {
            $path = null;
        }

        $notifications[] = [
            "noti_id" => (int)$row["noti_id"],
            "title" => $row["title"],
            "content" => $row["content"],
            "target_path" => $path,
            "is_read" => (int)$row["is_read"],
            "created_at" => $row["created_at"]
        ];
    }

    /* COUNT UNREAD */

    $countSql = "
        SELECT COUNT(*)
        FROM notifications AS n
        INNER JOIN users AS u
            ON n.user_id = u.user_id
        WHERE n.user_id = :user_id
            AND n.is_read = 0
            AND u.role = 'tenant'
            AND u.status = 'active'
    ";

    $countStmt = $conn->prepare($countSql);

    $countStmt->execute([
        ":user_id" => $userId
    ]);

    $unreadCount = (int)$countStmt->fetchColumn();

    /* CSRF TOKEN */

    if (empty($_SESSION["notification_csrf"])) {
        $_SESSION["notification_csrf"] =
            bin2hex(random_bytes(32));
    }

    /* RESPONSE */

    sendResponse(200, [
        "success" => true,
        "message" => "Lấy thông báo thành công",
        "data" => [
            "notifications" => $notifications,
            "unread_count" => $unreadCount
        ],
        "csrf_token" => $_SESSION["notification_csrf"]
    ]);

} catch (Throwable $e) {
    error_log($e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể tải thông báo"
    ]);
}
