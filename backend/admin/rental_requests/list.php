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
$roomIdParam = $_GET["room_id"] ?? "";
$searchParam = trim((string)($_GET["search"] ?? ""));

$allowedStatuses = ["pending", "contacted", "approved", "rejected"];
$whereClauses = [];
$params = [];

if ($statusParam !== "") {
    if (!in_array($statusParam, $allowedStatuses, true)) {
        sendResponse(400, [
            "success" => false,
            "message" => "Trạng thái yêu cầu không hợp lệ",
        ]);
    }
    $whereClauses[] = "rr.status = :status";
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
    $whereClauses[] = "rr.room_id = :room_id";
    $params[":room_id"] = $roomId;
}

if ($searchParam !== "") {
    $whereClauses[] = "(rr.full_name LIKE :s_name OR rr.phone LIKE :s_phone OR rr.email LIKE :s_email OR r.room_number LIKE :s_room)";
    $likeValue = "%" . $searchParam . "%";
    $params[":s_name"] = $likeValue;
    $params[":s_phone"] = $likeValue;
    $params[":s_email"] = $likeValue;
    $params[":s_room"] = $likeValue;
}

$whereSql = $whereClauses ? "WHERE " . implode(" AND ", $whereClauses) : "";

try {
    $sql = "SELECT
                rr.request_id,
                rr.room_id,
                rr.full_name,
                rr.phone,
                rr.email,
                rr.expected_move_in_date,
                rr.note,
                rr.status,
                rr.created_at,
                rr.updated_at,
                r.room_number,
                r.floor,
                r.price AS room_price,
                r.status AS room_status,
                rt.type_name
            FROM rental_requests AS rr
            INNER JOIN rooms AS r
                ON rr.room_id = r.room_id
            INNER JOIN room_types AS rt
                ON r.room_type_id = rt.type_id
            {$whereSql}
            ORDER BY
                FIELD(rr.status, 'pending', 'contacted', 'approved', 'rejected'),
                rr.created_at DESC,
                rr.request_id DESC";

    $stmt = $conn->prepare($sql);
    $stmt->execute($params);
    $requests = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $summarySql = "SELECT
                       COUNT(*) AS total,
                       SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
                       SUM(CASE WHEN status = 'contacted' THEN 1 ELSE 0 END) AS contacted,
                       SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
                       SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
                   FROM rental_requests";
    $summary = $conn->query($summarySql)->fetch(PDO::FETCH_ASSOC);

    $roomsStmt = $conn->query(
        "SELECT room_id, room_number, floor, status
         FROM rooms
         ORDER BY floor ASC, room_number ASC"
    );
    $rooms = $roomsStmt->fetchAll(PDO::FETCH_ASSOC);

    sendResponse(200, [
        "success" => true,
        "data" => [
            "requests" => $requests,
            "summary" => [
                "total" => (int)($summary["total"] ?? 0),
                "pending" => (int)($summary["pending"] ?? 0),
                "contacted" => (int)($summary["contacted"] ?? 0),
                "approved" => (int)($summary["approved"] ?? 0),
                "rejected" => (int)($summary["rejected"] ?? 0),
            ],
            "rooms" => $rooms,
        ],
    ]);
} catch (PDOException $e) {
    error_log("Admin rental_requests list failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể lấy danh sách yêu cầu thuê phòng",
    ]);
}
