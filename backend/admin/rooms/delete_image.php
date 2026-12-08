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

try {
    $imgStmt = $conn->prepare(
        "SELECT image_id, room_id, image_url
         FROM room_images
         WHERE image_id = :image_id
         LIMIT 1"
    );
    $imgStmt->execute([":image_id" => $imageId]);
    $image = $imgStmt->fetch(PDO::FETCH_ASSOC);

    if (!$image) {
        sendResponse(404, [
            "success" => false,
            "message" => "Không tìm thấy ảnh cần xóa",
        ]);
    }

    $roomId = (int)$image["room_id"];
    $imageUrl = $image["image_url"];

    $conn->beginTransaction();

    $delStmt = $conn->prepare("DELETE FROM room_images WHERE image_id = :image_id");
    $delStmt->execute([":image_id" => $imageId]);

    $roomStmt = $conn->prepare("SELECT image FROM rooms WHERE room_id = :room_id LIMIT 1");
    $roomStmt->execute([":room_id" => $roomId]);
    $currentCover = $roomStmt->fetchColumn();

    if ($currentCover === $imageUrl) {
        $nextStmt = $conn->prepare(
            "SELECT image_url FROM room_images WHERE room_id = :room_id ORDER BY sort_order ASC, image_id ASC LIMIT 1"
        );
        $nextStmt->execute([":room_id" => $roomId]);
        $nextCover = $nextStmt->fetchColumn();

        $updCoverStmt = $conn->prepare("UPDATE rooms SET image = :image WHERE room_id = :room_id");
        $updCoverStmt->execute([
            ":image" => $nextCover ?: null,
            ":room_id" => $roomId,
        ]);
    }

    $conn->commit();

    // Clean up local uploaded file if stored under backend/uploads/rooms/ and no longer referenced.
    if (preg_match("#/backend/uploads/rooms/([^/?]+)$#", $imageUrl, $matches)) {
        $refStmt = $conn->prepare("SELECT COUNT(*) FROM room_images WHERE image_url = :url");
        $refStmt->execute([":url" => $imageUrl]);
        $coverRefStmt = $conn->prepare("SELECT COUNT(*) FROM rooms WHERE image = :url");
        $coverRefStmt->execute([":url" => $imageUrl]);

        if ((int)$refStmt->fetchColumn() === 0 && (int)$coverRefStmt->fetchColumn() === 0) {
            $filePath = __DIR__ . "/../../uploads/rooms/" . basename($matches[1]);
            if (is_file($filePath)) {
                @unlink($filePath);
            }
        }
    }

    sendResponse(200, [
        "success" => true,
        "message" => "Xóa ảnh phòng thành công",
    ]);
} catch (PDOException $e) {
    if ($conn->inTransaction()) {
        $conn->rollBack();
    }
    error_log("Admin room delete_image failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể xóa ảnh phòng",
    ]);
}
