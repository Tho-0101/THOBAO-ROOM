
<?php

/* MARK NOTIFICATION READ */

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
$savedToken = $_SESSION["notification_csrf"] ?? "";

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

$markAll = ($data["mark_all"] ?? false) === true;

/* UPDATE STATUS */

try {
    $userId = (int)$_SESSION["user_id"];

    if ($markAll) {
        $sql = "
            UPDATE notifications AS n
            INNER JOIN users AS u
                ON n.user_id = u.user_id
            SET n.is_read = 1
            WHERE n.user_id = :user_id
                AND n.is_read = 0
                AND u.role = 'tenant'
                AND u.status = 'active'
        ";

        $stmt = $conn->prepare($sql);

        $stmt->execute([
            ":user_id" => $userId
        ]);
    } else {
        $notiId = filter_var(
            $data["noti_id"] ?? null,
            FILTER_VALIDATE_INT,
            [
                "options" => [
                    "min_range" => 1
                ]
            ]
        );

        if ($notiId === false) {
            sendResponse(400, [
                "success" => false,
                "message" => "Mã thông báo không hợp lệ"
            ]);
        }

        $sql = "
            UPDATE notifications AS n
            INNER JOIN users AS u
                ON n.user_id = u.user_id
            SET n.is_read = 1
            WHERE n.noti_id = :noti_id
                AND n.user_id = :user_id
                AND u.role = 'tenant'
                AND u.status = 'active'
        ";

        $stmt = $conn->prepare($sql);

        $stmt->execute([
            ":noti_id" => $notiId,
            ":user_id" => $userId
        ]);
    }

    sendResponse(200, [
        "success" => true,
        "message" => "Đã cập nhật trạng thái thông báo"
    ]);

} catch (Throwable $e) {
    error_log($e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể cập nhật thông báo"
    ]);
}
