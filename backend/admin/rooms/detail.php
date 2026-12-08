<?php
require_once __DIR__ . "/../auth/require_admin.php";

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ",
    ]);
}

requireAdminAuth($conn);

$roomId = filter_var($_GET["id"] ?? null, FILTER_VALIDATE_INT, [
    "options" => ["min_range" => 1],
]);

if ($roomId === false || $roomId === null) {
    sendResponse(400, [
        "success" => false,
        "message" => "ID phòng không hợp lệ",
    ]);
}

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
                rt.description AS type_description
            FROM rooms AS r
            INNER JOIN room_types AS rt
                ON r.room_type_id = rt.type_id
            WHERE r.room_id = :room_id
            LIMIT 1";

    $stmt = $conn->prepare($sql);
    $stmt->execute([":room_id" => $roomId]);
    $room = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$room) {
        sendResponse(404, [
            "success" => false,
            "message" => "Không tìm thấy phòng",
        ]);
    }

    $imgStmt = $conn->prepare(
        "SELECT image_id, room_id, image_url, caption, sort_order
         FROM room_images
         WHERE room_id = :room_id
         ORDER BY sort_order ASC, image_id ASC"
    );
    $imgStmt->execute([":room_id" => $roomId]);
    $room["images"] = $imgStmt->fetchAll(PDO::FETCH_ASSOC);

    $contractStmt = $conn->prepare(
        "SELECT
            c.contract_id,
            c.start_date,
            c.end_date,
            c.deposit,
            c.status,
            u.full_name,
            u.phone,
            u.email
         FROM contracts AS c
         INNER JOIN tenants AS t ON c.tenant_id = t.tenant_id
         INNER JOIN users AS u ON t.user_id = u.user_id
         WHERE c.room_id = :room_id
            AND c.status = 'active'
         ORDER BY c.contract_id DESC
         LIMIT 1"
    );
    $contractStmt->execute([":room_id" => $roomId]);
    $room["active_contract"] = $contractStmt->fetch(PDO::FETCH_ASSOC) ?: null;

    sendResponse(200, [
        "success" => true,
        "data" => $room,
    ]);
} catch (PDOException $e) {
    error_log("Admin room detail failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể lấy chi tiết phòng",
    ]);
}
