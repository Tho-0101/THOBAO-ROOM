<?php
require_once __DIR__ . "/../auth/require_admin.php";

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ",
    ]);
}

requireAdminAuth($conn);

$userIdParam = $_GET["user_id"] ?? "";
$targetPathParam = trim((string)($_GET["target_path"] ?? ""));
$isReadParam = $_GET["is_read"] ?? "";
$searchParam = trim((string)($_GET["search"] ?? ""));

$whereClauses = ["u.role = 'tenant'"];
$params = [];

if ($userIdParam !== "") {
    $userId = filter_var($userIdParam, FILTER_VALIDATE_INT, [
        "options" => ["min_range" => 1],
    ]);
    if ($userId === false) {
        sendResponse(400, [
            "success" => false,
            "message" => "ID người nhận không hợp lệ",
        ]);
    }
    $whereClauses[] = "n.user_id = :user_id";
    $params[":user_id"] = $userId;
}

if ($targetPathParam === "general") {
    $whereClauses[] = "n.target_path IS NULL";
} elseif ($targetPathParam !== "") {
    $allowedPaths = ["/tenant/invoices", "/tenant/repairs", "/tenant/contracts"];
    if (!in_array($targetPathParam, $allowedPaths, true)) {
        sendResponse(400, [
            "success" => false,
            "message" => "Đường dẫn đích không hợp lệ",
        ]);
    }
    $whereClauses[] = "n.target_path = :target_path";
    $params[":target_path"] = $targetPathParam;
}

if ($isReadParam !== "") {
    if (!in_array((string)$isReadParam, ["0", "1"], true)) {
        sendResponse(400, [
            "success" => false,
            "message" => "Trạng thái đọc không hợp lệ",
        ]);
    }
    $whereClauses[] = "n.is_read = :is_read";
    $params[":is_read"] = (int)$isReadParam;
}

if ($searchParam !== "") {
    $whereClauses[] = "(n.title LIKE :s_title OR n.content LIKE :s_content OR u.full_name LIKE :s_name OR u.username LIKE :s_user)";
    $likeValue = "%" . $searchParam . "%";
    $params[":s_title"] = $likeValue;
    $params[":s_content"] = $likeValue;
    $params[":s_name"] = $likeValue;
    $params[":s_user"] = $likeValue;
}

$whereSql = "WHERE " . implode(" AND ", $whereClauses);

try {
    $sql = "SELECT
                n.noti_id,
                n.user_id,
                n.title,
                n.content,
                n.target_path,
                n.is_read,
                n.created_at,
                u.username,
                u.full_name,
                u.status AS account_status,
                (
                    SELECT r.room_number
                    FROM tenants AS t2
                    INNER JOIN contracts AS c2 ON t2.tenant_id = c2.tenant_id
                    INNER JOIN rooms AS r ON c2.room_id = r.room_id
                    WHERE t2.user_id = u.user_id
                        AND c2.status = 'active'
                    ORDER BY c2.contract_id DESC
                    LIMIT 1
                ) AS room_number
            FROM notifications AS n
            INNER JOIN users AS u
                ON n.user_id = u.user_id
            {$whereSql}
            ORDER BY n.created_at DESC, n.noti_id DESC
            LIMIT 200";

    $stmt = $conn->prepare($sql);
    $stmt->execute($params);
    $notifications = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $summarySql = "SELECT
                       COUNT(*) AS total,
                       SUM(CASE WHEN n.is_read = 0 THEN 1 ELSE 0 END) AS unread,
                       SUM(CASE WHEN n.is_read = 1 THEN 1 ELSE 0 END) AS read_count,
                       SUM(CASE WHEN n.target_path IS NULL THEN 1 ELSE 0 END) AS general_count
                   FROM notifications AS n
                   INNER JOIN users AS u ON n.user_id = u.user_id
                   WHERE u.role = 'tenant'";
    $summary = $conn->query($summarySql)->fetch(PDO::FETCH_ASSOC);

    $tenantsStmt = $conn->query(
        "SELECT
            u.user_id,
            u.username,
            u.full_name,
            u.phone,
            (
                SELECT r.room_number
                FROM tenants AS t2
                INNER JOIN contracts AS c2 ON t2.tenant_id = c2.tenant_id
                INNER JOIN rooms AS r ON c2.room_id = r.room_id
                WHERE t2.user_id = u.user_id
                    AND c2.status = 'active'
                ORDER BY c2.contract_id DESC
                LIMIT 1
            ) AS room_number
         FROM users AS u
         WHERE u.role = 'tenant'
            AND u.status = 'active'
         ORDER BY u.full_name ASC"
    );
    $activeTenants = $tenantsStmt->fetchAll(PDO::FETCH_ASSOC);

    sendResponse(200, [
        "success" => true,
        "data" => [
            "notifications" => $notifications,
            "summary" => [
                "total" => (int)($summary["total"] ?? 0),
                "unread" => (int)($summary["unread"] ?? 0),
                "read_count" => (int)($summary["read_count"] ?? 0),
                "general_count" => (int)($summary["general_count"] ?? 0),
            ],
            "active_tenants" => $activeTenants,
        ],
    ]);
} catch (PDOException $e) {
    error_log("Admin notifications list failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể lấy danh sách thông báo",
    ]);
}
