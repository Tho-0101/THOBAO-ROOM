<?php
require_once __DIR__ . "/../auth/require_admin.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ",
    ]);
}

requireAdminAuth($conn);

$data = json_decode(file_get_contents("php://input"), true);

if (!is_array($data)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Dữ liệu không hợp lệ",
    ]);
}

$roomId = filter_var($data["room_id"] ?? null, FILTER_VALIDATE_INT, [
    "options" => ["min_range" => 1],
]);
$roomTypeId = filter_var($data["room_type_id"] ?? null, FILTER_VALIDATE_INT, [
    "options" => ["min_range" => 1],
]);
$area = filter_var($data["area"] ?? null, FILTER_VALIDATE_FLOAT);
$price = filter_var($data["price"] ?? null, FILTER_VALIDATE_FLOAT);
$status = trim((string)($data["status"] ?? ""));
$description = trim((string)($data["description"] ?? ""));
$image = array_key_exists("image", $data) ? trim((string)$data["image"]) : null;

$allowedStatuses = ["available", "occupied", "maintenance"];

if ($roomId === false || $roomId === null) {
    sendResponse(400, [
        "success" => false,
        "message" => "ID phòng không hợp lệ",
    ]);
}

if ($roomTypeId === false || $roomTypeId === null) {
    sendResponse(400, [
        "success" => false,
        "message" => "Loại phòng không hợp lệ",
    ]);
}

if ($area === false || $area <= 0 || $area > 500) {
    sendResponse(400, [
        "success" => false,
        "message" => "Diện tích phòng phải lớn hơn 0 và nhỏ hơn 500 m²",
    ]);
}

if ($price === false || $price <= 0) {
    sendResponse(400, [
        "success" => false,
        "message" => "Giá thuê phòng phải lớn hơn 0",
    ]);
}

if (!in_array($status, $allowedStatuses, true)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Trạng thái phòng phải là available, occupied hoặc maintenance",
    ]);
}

if (strlen($description) > 5000) {
    sendResponse(400, [
        "success" => false,
        "message" => "Mô tả phòng quá dài",
    ]);
}

if ($image !== null && strlen($image) > 255) {
    sendResponse(400, [
        "success" => false,
        "message" => "Đường dẫn ảnh đại diện quá dài (tối đa 255 ký tự)",
    ]);
}

try {
    $roomCheck = $conn->prepare("SELECT room_id, image FROM rooms WHERE room_id = :room_id LIMIT 1");
    $roomCheck->execute([":room_id" => $roomId]);
    $existingRoom = $roomCheck->fetch(PDO::FETCH_ASSOC);

    if (!$existingRoom) {
        sendResponse(404, [
            "success" => false,
            "message" => "Không tìm thấy phòng cần cập nhật",
        ]);
    }

    $typeCheck = $conn->prepare("SELECT type_id FROM room_types WHERE type_id = :type_id LIMIT 1");
    $typeCheck->execute([":type_id" => $roomTypeId]);
    if (!$typeCheck->fetch()) {
        sendResponse(400, [
            "success" => false,
            "message" => "Loại phòng không tồn tại",
        ]);
    }

    $finalImage = $image !== null ? ($image === "" ? null : $image) : $existingRoom["image"];

    $updateSql = "UPDATE rooms
                  SET room_type_id = :room_type_id,
                      area = :area,
                      price = :price,
                      status = :status,
                      description = :description,
                      image = :image
                  WHERE room_id = :room_id";

    $stmt = $conn->prepare($updateSql);
    $stmt->execute([
        ":room_type_id" => $roomTypeId,
        ":area" => round($area, 1),
        ":price" => round($price, 0),
        ":status" => $status,
        ":description" => $description === "" ? null : $description,
        ":image" => $finalImage,
        ":room_id" => $roomId,
    ]);

    sendResponse(200, [
        "success" => true,
        "message" => "Cập nhật thông tin phòng thành công",
    ]);
} catch (PDOException $e) {
    error_log("Admin room update failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể cập nhật thông tin phòng",
    ]);
}
