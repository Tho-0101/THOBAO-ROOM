<?php
require_once __DIR__ . "/../auth/require_admin.php";
$rentalPolicy = require __DIR__ . "/../../config/rental_policy.php";

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ",
    ]);
}

requireAdminAuth($conn);

$statusParam = trim((string)($_GET["status"] ?? ""));
$roomIdParam = $_GET["room_id"] ?? "";
$searchParam = trim((string)($_GET["search"] ?? ""));

$allowedStatuses = ["pending", "active", "rejected", "ended"];
$whereClauses = [];
$params = [];

if ($statusParam !== "") {
    if (!in_array($statusParam, $allowedStatuses, true)) {
        sendResponse(400, [
            "success" => false,
            "message" => "Trạng thái hợp đồng không hợp lệ",
        ]);
    }
    $whereClauses[] = "c.status = :status";
    $params[":status"] = $statusParam;
}

if ($roomIdParam !== "") {
    $roomId = filter_var($roomIdParam, FILTER_VALIDATE_INT, [
        "options" => ["min_range" => 1],
    ]);
    if ($roomId === false) {
        sendResponse(400, [
            "success" => false,
            "message" => "ID phòng không hợp lệ",
        ]);
    }
    $whereClauses[] = "c.room_id = :room_id";
    $params[":room_id"] = $roomId;
}

if ($searchParam !== "") {
    $whereClauses[] = "(u.full_name LIKE :s_name OR u.username LIKE :s_user OR u.phone LIKE :s_phone OR r.room_number LIKE :s_room)";
    $likeValue = "%" . $searchParam . "%";
    $params[":s_name"] = $likeValue;
    $params[":s_user"] = $likeValue;
    $params[":s_phone"] = $likeValue;
    $params[":s_room"] = $likeValue;
}

$whereSql = $whereClauses ? "WHERE " . implode(" AND ", $whereClauses) : "";

try {
    $sql = "SELECT
                c.contract_id,
                c.tenant_id,
                c.room_id,
                c.start_date,
                c.end_date,
                c.deposit,
                c.status,
                c.rejection_reason,
                c.created_at,
                c.updated_at,
                u.user_id,
                u.username,
                u.full_name,
                u.email,
                u.phone,
                u.status AS account_status,
                t.cccd,
                r.room_number,
                r.floor,
                r.area,
                r.price AS room_price,
                r.status AS room_status,
                rt.type_name
            FROM contracts AS c
            INNER JOIN tenants AS t
                ON c.tenant_id = t.tenant_id
            INNER JOIN users AS u
                ON t.user_id = u.user_id
            INNER JOIN rooms AS r
                ON c.room_id = r.room_id
            INNER JOIN room_types AS rt
                ON r.room_type_id = rt.type_id
            {$whereSql}
            ORDER BY
                FIELD(c.status, 'pending', 'active', 'ended', 'rejected'),
                c.contract_id DESC";

    $stmt = $conn->prepare($sql);
    $stmt->execute($params);
    $contracts = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $summarySql = "SELECT
                       COUNT(*) AS total,
                       SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
                       SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active,
                       SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected,
                       SUM(CASE WHEN status = 'ended' THEN 1 ELSE 0 END) AS ended
                   FROM contracts";
    $summary = $conn->query($summarySql)->fetch(PDO::FETCH_ASSOC);

    $tenantsStmt = $conn->query(
        "SELECT
            t.tenant_id,
            u.username,
            u.full_name,
            u.phone,
            u.status AS account_status,
            EXISTS(
                SELECT 1 FROM contracts AS c2
                WHERE c2.tenant_id = t.tenant_id AND c2.status = 'active'
            ) AS has_active_contract
         FROM tenants AS t
         INNER JOIN users AS u ON t.user_id = u.user_id
         WHERE u.role = 'tenant'
         ORDER BY t.tenant_id DESC"
    );
    $tenants = $tenantsStmt->fetchAll(PDO::FETCH_ASSOC);

    $roomsStmt = $conn->query(
        "SELECT
            r.room_id,
            r.room_number,
            r.floor,
            r.price,
            r.status,
            EXISTS(
                SELECT 1 FROM contracts AS c3
                WHERE c3.room_id = r.room_id AND c3.status = 'active'
            ) AS has_active_contract
         FROM rooms AS r
         ORDER BY r.floor ASC, r.room_number ASC"
    );
    $rooms = $roomsStmt->fetchAll(PDO::FETCH_ASSOC);

    sendResponse(200, [
        "success" => true,
        "data" => [
            "contracts" => $contracts,
            "summary" => [
                "total" => (int)($summary["total"] ?? 0),
                "pending" => (int)($summary["pending"] ?? 0),
                "active" => (int)($summary["active"] ?? 0),
                "rejected" => (int)($summary["rejected"] ?? 0),
                "ended" => (int)($summary["ended"] ?? 0),
            ],
            "policy" => $rentalPolicy,
            "tenants" => $tenants,
            "rooms" => $rooms,
        ],
    ]);
} catch (PDOException $e) {
    error_log("Admin contracts list failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể lấy danh sách hợp đồng",
    ]);
}
