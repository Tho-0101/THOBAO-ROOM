<?php

/* REPAIR REQUEST LIST */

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

/* BUILD BASE URL */

function getProjectBaseUrl()
{
    $isHttps =
        (!empty($_SERVER["HTTPS"]) && $_SERVER["HTTPS"] !== "off") ||
        (($_SERVER["SERVER_PORT"] ?? "") == 443);

    $scheme = $isHttps ? "https" : "http";
    $host = $_SERVER["HTTP_HOST"] ?? "localhost";

    $scriptName = str_replace("\\", "/", $_SERVER["SCRIPT_NAME"] ?? "");
    $backendPos = strpos($scriptName, "/backend/");

    if ($backendPos !== false) {
        $projectPath = substr($scriptName, 0, $backendPos);
    } else {
        $projectPath = rtrim(dirname($scriptName), "/");
    }

    return $scheme . "://" . $host . $projectPath;
}

/* LOAD DATA */

try {
    $userId = (int)$_SESSION["user_id"];
    $baseUrl = getProjectBaseUrl();

    /* CURRENT ROOM */

    $roomSql = "
        SELECT
            c.contract_id,
            r.room_number,
            r.floor
        FROM contracts AS c
        INNER JOIN tenants AS t
            ON c.tenant_id = t.tenant_id
        INNER JOIN users AS u
            ON t.user_id = u.user_id
        INNER JOIN rooms AS r
            ON c.room_id = r.room_id
        WHERE u.user_id = :user_id
            AND u.role = 'tenant'
            AND u.status = 'active'
            AND c.status = 'active'
            AND (
                c.start_date IS NULL
                OR c.start_date <= CURDATE()
            )
            AND (
                c.end_date IS NULL
                OR c.end_date >= CURDATE()
            )
        ORDER BY c.contract_id DESC
        LIMIT 1
    ";

    $roomStmt = $conn->prepare($roomSql);

    $roomStmt->execute([
        ":user_id" => $userId
    ]);

    $room = $roomStmt->fetch(PDO::FETCH_ASSOC);

    /* REPAIR HISTORY */

    $hasResolvedImageCol = (bool)$conn->query(
        "SHOW COLUMNS FROM repair_requests LIKE 'resolved_image_path'"
    )->fetch();

    $resolvedSelect = $hasResolvedImageCol
        ? "rr.resolved_image_path,"
        : "NULL AS resolved_image_path,";

    $repairSql = "
        SELECT
            rr.repair_id,
            rr.category,
            rr.title,
            rr.description,
            rr.image_path,
            {$resolvedSelect}
            rr.status,
            rr.admin_note,
            rr.created_at,
            rr.updated_at,
            rr.completed_at,
            r.room_number
        FROM repair_requests AS rr
        INNER JOIN contracts AS c
            ON rr.contract_id = c.contract_id
        INNER JOIN tenants AS t
            ON c.tenant_id = t.tenant_id
        INNER JOIN users AS u
            ON t.user_id = u.user_id
        INNER JOIN rooms AS r
            ON c.room_id = r.room_id
        WHERE u.user_id = :user_id
            AND u.role = 'tenant'
            AND u.status = 'active'
        ORDER BY
            rr.created_at DESC,
            rr.repair_id DESC
    ";

    $repairStmt = $conn->prepare($repairSql);

    $repairStmt->execute([
        ":user_id" => $userId
    ]);

    $rows = $repairStmt->fetchAll(PDO::FETCH_ASSOC);

    $repairs = array_map(function ($item) use ($baseUrl) {
        return [
            "repair_id" => (int)$item["repair_id"],
            "category" => $item["category"],
            "title" => $item["title"],
            "description" => $item["description"],
            "image_path" => $item["image_path"],
            "image_url" => !empty($item["image_path"])
                ? $baseUrl . "/backend/" . ltrim($item["image_path"], "/")
                : null,
            "resolved_image_path" => $item["resolved_image_path"],
            "resolved_image_url" => !empty($item["resolved_image_path"])
                ? $baseUrl . "/backend/" . ltrim($item["resolved_image_path"], "/")
                : null,
            "status" => $item["status"],
            "admin_note" => $item["admin_note"],
            "created_at" => $item["created_at"],
            "updated_at" => $item["updated_at"],
            "completed_at" => $item["completed_at"],
            "room_number" => $item["room_number"]
        ];
    }, $rows);

    /* CSRF TOKEN */

    if (empty($_SESSION["repair_csrf"])) {
        $_SESSION["repair_csrf"] = bin2hex(random_bytes(32));
    }

    sendResponse(200, [
        "success" => true,
        "message" => "Lấy yêu cầu sửa chữa thành công",
        "data" => [
            "current_room" => $room ? [
                "contract_id" => (int)$room["contract_id"],
                "room_number" => $room["room_number"],
                "floor" => (int)$room["floor"]
            ] : null,
            "requests" => $repairs
        ],
        "csrf_token" => $_SESSION["repair_csrf"]
    ]);

} catch (Throwable $e) {
    error_log($e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể tải danh sách sửa chữa"
    ]);
}
?>