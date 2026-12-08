<?php
require_once __DIR__ . "/../auth/require_admin.php";

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ",
    ]);
}

requireAdminAuth($conn);

$statusParam = trim((string)($_GET["status"] ?? ""));
$hasRoomParam = trim((string)($_GET["has_room"] ?? ""));
$searchParam = trim((string)($_GET["search"] ?? ""));

$whereClauses = ["u.role = 'tenant'"];
$params = [];

if ($statusParam !== "") {
    if (!in_array($statusParam, ["active", "locked"], true)) {
        sendResponse(400, [
            "success" => false,
            "message" => "Trạng thái tài khoản không hợp lệ",
        ]);
    }
    $whereClauses[] = "u.status = :status";
    $params[":status"] = $statusParam;
}

if ($hasRoomParam === "1") {
    $whereClauses[] = "ac.contract_id IS NOT NULL";
} elseif ($hasRoomParam === "0") {
    $whereClauses[] = "ac.contract_id IS NULL";
}

if ($searchParam !== "") {
    $whereClauses[] = "(u.username LIKE :s_user OR u.full_name LIKE :s_name OR u.email LIKE :s_email OR u.phone LIKE :s_phone OR t.cccd LIKE :s_cccd OR r.room_number LIKE :s_room)";
    $likeValue = "%" . $searchParam . "%";
    $params[":s_user"] = $likeValue;
    $params[":s_name"] = $likeValue;
    $params[":s_email"] = $likeValue;
    $params[":s_phone"] = $likeValue;
    $params[":s_cccd"] = $likeValue;
    $params[":s_room"] = $likeValue;
}

$whereSql = "WHERE " . implode(" AND ", $whereClauses);

try {
    $sql = "SELECT
                t.tenant_id,
                t.user_id,
                t.cccd,
                t.address,
                t.note,
                t.created_at AS tenant_created_at,
                u.username,
                u.full_name,
                u.email,
                u.phone,
                u.status,
                u.created_at AS user_created_at,
                ac.contract_id AS active_contract_id,
                ac.room_id AS active_room_id,
                ac.start_date AS contract_start_date,
                ac.end_date AS contract_end_date,
                r.room_number AS active_room_number,
                r.floor AS active_room_floor,
                (
                    SELECT COUNT(*)
                    FROM contracts AS c_all
                    WHERE c_all.tenant_id = t.tenant_id
                ) AS total_contracts
            FROM tenants AS t
            INNER JOIN users AS u
                ON t.user_id = u.user_id
            LEFT JOIN contracts AS ac
                ON ac.contract_id = (
                    SELECT c2.contract_id
                    FROM contracts AS c2
                    WHERE c2.tenant_id = t.tenant_id
                        AND c2.status = 'active'
                    ORDER BY c2.contract_id DESC
                    LIMIT 1
                )
            LEFT JOIN rooms AS r
                ON ac.room_id = r.room_id
            {$whereSql}
            ORDER BY t.tenant_id DESC";

    $stmt = $conn->prepare($sql);
    $stmt->execute($params);
    $tenants = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $summarySql = "SELECT
                       COUNT(*) AS total,
                       SUM(CASE WHEN u.status = 'active' THEN 1 ELSE 0 END) AS active,
                       SUM(CASE WHEN u.status = 'locked' THEN 1 ELSE 0 END) AS locked,
                       SUM(CASE WHEN EXISTS (
                           SELECT 1 FROM contracts AS c
                           WHERE c.tenant_id = t.tenant_id AND c.status = 'active'
                       ) THEN 1 ELSE 0 END) AS renting
                   FROM tenants AS t
                   INNER JOIN users AS u ON t.user_id = u.user_id
                   WHERE u.role = 'tenant'";
    $summary = $conn->query($summarySql)->fetch(PDO::FETCH_ASSOC);

    sendResponse(200, [
        "success" => true,
        "data" => [
            "tenants" => $tenants,
            "summary" => [
                "total" => (int)($summary["total"] ?? 0),
                "active" => (int)($summary["active"] ?? 0),
                "locked" => (int)($summary["locked"] ?? 0),
                "renting" => (int)($summary["renting"] ?? 0),
            ],
        ],
    ]);
} catch (PDOException $e) {
    error_log("Admin tenants list failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể lấy danh sách người thuê",
    ]);
}
