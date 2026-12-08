<?php
require_once __DIR__ . "/../auth/require_admin.php";

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ",
    ]);
}

requireAdminAuth($conn);

$floorParam = $_GET["floor"] ?? "";
$statusParam = trim((string)($_GET["status"] ?? ""));
$searchParam = trim((string)($_GET["search"] ?? ""));

$whereClauses = [];
$params = [];

if ($floorParam !== "") {
    $floor = filter_var($floorParam, FILTER_VALIDATE_INT, [
        "options" => ["min_range" => 1, "max_range" => 20],
    ]);

    if ($floor === false) {
        sendResponse(400, [
            "success" => false,
            "message" => "Tầng lọc không hợp lệ",
        ]);
    }

    $whereClauses[] = "r.floor = :floor";
    $params[":floor"] = $floor;
}

$allowedStatuses = ["available", "occupied", "maintenance"];
if ($statusParam !== "") {
    if (!in_array($statusParam, $allowedStatuses, true)) {
        sendResponse(400, [
            "success" => false,
            "message" => "Trạng thái phòng không hợp lệ",
        ]);
    }

    $whereClauses[] = "r.status = :status";
    $params[":status"] = $statusParam;
}

if ($searchParam !== "") {
    $whereClauses[] = "(r.room_number LIKE :search OR r.description LIKE :search_desc OR rt.type_name LIKE :search_type)";
    $likeValue = "%" . $searchParam . "%";
    $params[":search"] = $likeValue;
    $params[":search_desc"] = $likeValue;
    $params[":search_type"] = $likeValue;
}

$whereSql = $whereClauses ? "WHERE " . implode(" AND ", $whereClauses) : "";

try {
    $sql = "SELECT
                r.room_id,
                r.room_type_id,
                r.room_number,
                r.floor,
                r.area,
                r.price,
                r.status,
                r.description,
                r.image,
                r.created_at,
                r.updated_at,
                rt.type_name,
                rt.max_people,
                (
                    SELECT COUNT(*)
                    FROM room_images AS ri
                    WHERE ri.room_id = r.room_id
                ) AS image_count,
                (
                    SELECT u.full_name
                    FROM contracts AS c
                    INNER JOIN tenants AS t ON c.tenant_id = t.tenant_id
                    INNER JOIN users AS u ON t.user_id = u.user_id
                    WHERE c.room_id = r.room_id
                        AND c.status = 'active'
                    ORDER BY c.contract_id DESC
                    LIMIT 1
                ) AS current_tenant_name
            FROM rooms AS r
            INNER JOIN room_types AS rt
                ON r.room_type_id = rt.type_id
            {$whereSql}
            ORDER BY r.floor ASC, r.room_number ASC";

    $stmt = $conn->prepare($sql);
    $stmt->execute($params);
    $rooms = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $typeStmt = $conn->query(
        "SELECT type_id, type_name, max_people, description
         FROM room_types
         ORDER BY type_id ASC"
    );
    $roomTypes = $typeStmt->fetchAll(PDO::FETCH_ASSOC);

    sendResponse(200, [
        "success" => true,
        "data" => [
            "rooms" => $rooms,
            "room_types" => $roomTypes,
        ],
    ]);
} catch (PDOException $e) {
    error_log("Admin rooms list failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể lấy danh sách phòng trọ",
    ]);
}
