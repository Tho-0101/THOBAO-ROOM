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

$imageId = filter_var($data["image_id"] ?? null, FILTER_VALIDATE_INT, [
    "options" => ["min_range" => 1],
]);

if ($imageId === false || $imageId === null) {
    sendResponse(400, [
        "success" => false,
        "message" => "ID ảnh không hợp lệ",
    ]);
}

$setAsCover = filter_var($data["set_as_cover"] ?? false, FILTER_VALIDATE_BOOLEAN);
$hasCaption = array_key_exists("caption", $data);
$hasSortOrder = array_key_exists("sort_order", $data);

$caption = $hasCaption ? trim((string)$data["caption"]) : null;
if ($hasCaption && strlen($caption) > 120) {
    sendResponse(400, [
        "success" => false,
        "message" => "Chú thích ảnh tối đa 120 ký tự",
    ]);
}

$sortOrder = null;
if ($hasSortOrder) {
    $sortOrder = filter_var($data["sort_order"], FILTER_VALIDATE_INT, [
        "options" => ["min_range" => 1, "max_range" => 65535],
    ]);
    if ($sortOrder === false) {
        sendResponse(400, [
            "success" => false,
            "message" => "Thứ tự hiển thị phải là số nguyên dương",
        ]);
    }
}

try {
    $imgStmt = $conn->prepare(
        "SELECT image_id, room_id, image_url, caption, sort_order
         FROM room_images
         WHERE image_id = :image_id
         LIMIT 1"
    );
    $imgStmt->execute([":image_id" => $imageId]);
    $image = $imgStmt->fetch(PDO::FETCH_ASSOC);

    if (!$image) {
        sendResponse(404, [
            "success" => false,
            "message" => "Không tìm thấy ảnh phòng",
        ]);
    }

    $conn->beginTransaction();

    if ($hasCaption || $hasSortOrder) {
        $nextCaption = $hasCaption ? ($caption === "" ? null : $caption) : $image["caption"];
        $nextOrder = $hasSortOrder ? $sortOrder : (int)$image["sort_order"];

        $updStmt = $conn->prepare(
            "UPDATE room_images
             SET caption = :caption, sort_order = :sort_order
             WHERE image_id = :image_id"
        );
        $updStmt->execute([
            ":caption" => $nextCaption,
            ":sort_order" => $nextOrder,
            ":image_id" => $imageId,
        ]);
    }

    if ($setAsCover) {
        $coverStmt = $conn->prepare("UPDATE rooms SET image = :image WHERE room_id = :room_id");
        $coverStmt->execute([
            ":image" => $image["image_url"],
            ":room_id" => (int)$image["room_id"],
        ]);
    }

    $conn->commit();

    sendResponse(200, [
        "success" => true,
        "message" => $setAsCover ? "Đã đặt làm ảnh đại diện phòng" : "Cập nhật thông tin ảnh thành công",
    ]);
} catch (PDOException $e) {
    if ($conn->inTransaction()) {
        $conn->rollBack();
    }
    error_log("Admin room update_image failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể cập nhật ảnh phòng",
    ]);
}
