<?php
require_once __DIR__ . "/../auth/require_admin.php";
require_once __DIR__ . "/../helpers/url.php";

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ",
    ]);
}

requireAdminAuth($conn);

$statusParam = trim((string)($_GET["status"] ?? ""));
$roomIdParam = $_GET["room_id"] ?? "";
$categoryParam = trim((string)($_GET["category"] ?? ""));
$searchParam = trim((string)($_GET["search"] ?? ""));

$whereClauses = [];
$params = [];

if ($statusParam !== "") {
    if (!in_array($statusParam, ["pending", "processing", "completed"], true)) {
        sendResponse(400, [
            "success" => false,
            "message" => "Trạng thái yêu cầu sửa chữa không hợp lệ",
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
    $whereClauses[] = "r.room_id = :room_id";
    $params[":room_id"] = $roomId;
}

if ($categoryParam !== "") {
    if (!in_array($categoryParam, ["electricity", "water", "furniture", "internet", "other"], true)) {
        sendResponse(400, [
            "success" => false,
            "message" => "Loại sự cố không hợp lệ",
        ]);
    }
    $whereClauses[] = "rr.category = :category";
    $params[":category"] = $categoryParam;
}

if ($searchParam !== "") {
    $whereClauses[] = "(rr.title LIKE :s_title OR rr.description LIKE :s_desc OR r.room_number LIKE :s_room OR u.full_name LIKE :s_name)";
    $likeValue = "%" . $searchParam . "%";
    $params[":s_title"] = $likeValue;
    $params[":s_desc"] = $likeValue;
    $params[":s_room"] = $likeValue;
    $params[":s_name"] = $likeValue;
}

$whereSql = $whereClauses ? "WHERE " . implode(" AND ", $whereClauses) : "";

try {
    $baseUrl = getProjectBaseUrl();

    $sql = "SELECT
                rr.repair_id,
                rr.contract_id,
                rr.category,
                rr.title,
                rr.description,
                rr.image_path,
                rr.resolved_image_path,
                rr.status,
                rr.admin_note,
                rr.created_at,
                rr.updated_at,
                rr.completed_at,
                r.room_id,
                r.room_number,
                r.floor,
                u.user_id,
                u.username,
                u.full_name,
                u.phone
            FROM repair_requests AS rr
            INNER JOIN contracts AS c
                ON rr.contract_id = c.contract_id
            INNER JOIN tenants AS t
                ON c.tenant_id = t.tenant_id
            INNER JOIN users AS u
                ON t.user_id = u.user_id
            INNER JOIN rooms AS r
                ON c.room_id = r.room_id
            {$whereSql}
            ORDER BY
                FIELD(rr.status, 'pending', 'processing', 'completed'),
                rr.created_at DESC,
                rr.repair_id DESC";

    $stmt = $conn->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $repairs = array_map(function ($item) use ($baseUrl) {
        return [
            "repair_id" => (int)$item["repair_id"],
            "contract_id" => (int)$item["contract_id"],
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
            "room_id" => (int)$item["room_id"],
            "room_number" => $item["room_number"],
            "floor" => (int)$item["floor"],
            "user_id" => (int)$item["user_id"],
            "username" => $item["username"],
            "full_name" => $item["full_name"],
            "phone" => $item["phone"],
        ];
    }, $rows);

    $summarySql = "SELECT
                       COUNT(*) AS total,
                       SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
                       SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END) AS processing,
                       SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed
                   FROM repair_requests";
    $summary = $conn->query($summarySql)->fetch(PDO::FETCH_ASSOC);

    $roomsStmt = $conn->query(
        "SELECT room_id, room_number, floor FROM rooms ORDER BY floor ASC, room_number ASC"
    );
    $rooms = $roomsStmt->fetchAll(PDO::FETCH_ASSOC);

    sendResponse(200, [
        "success" => true,
        "data" => [
            "repairs" => $repairs,
            "summary" => [
                "total" => (int)($summary["total"] ?? 0),
                "pending" => (int)($summary["pending"] ?? 0),
                "processing" => (int)($summary["processing"] ?? 0),
                "completed" => (int)($summary["completed"] ?? 0),
            ],
            "rooms" => $rooms,
        ],
    ]);
} catch (PDOException $e) {
    error_log("Admin repairs list failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể lấy danh sách yêu cầu sửa chữa",
    ]);
}
