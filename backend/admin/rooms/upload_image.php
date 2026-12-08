<?php
require_once __DIR__ . "/../auth/require_admin.php";
require_once __DIR__ . "/../helpers/url.php";
require_once __DIR__ . "/../helpers/upload.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ",
    ]);
}

requireAdminAuth($conn);

$contentType = $_SERVER["CONTENT_TYPE"] ?? "";
$isJson = stripos($contentType, "application/json") !== false;
$input = $isJson ? (json_decode(file_get_contents("php://input"), true) ?: []) : $_POST;

$roomId = filter_var($input["room_id"] ?? null, FILTER_VALIDATE_INT, [
    "options" => ["min_range" => 1],
]);
$caption = trim((string)($input["caption"] ?? ""));
$sortOrderRaw = $input["sort_order"] ?? "";
$setAsCover = filter_var($input["set_as_cover"] ?? false, FILTER_VALIDATE_BOOLEAN);

if ($roomId === false || $roomId === null) {
    sendResponse(400, [
        "success" => false,
        "message" => "ID phòng không hợp lệ",
    ]);
}

if (strlen($caption) > 120) {
    sendResponse(400, [
        "success" => false,
        "message" => "Chú thích ảnh tối đa 120 ký tự",
    ]);
}

try {
    $roomStmt = $conn->prepare("SELECT room_id, image FROM rooms WHERE room_id = :room_id LIMIT 1");
    $roomStmt->execute([":room_id" => $roomId]);
    $room = $roomStmt->fetch(PDO::FETCH_ASSOC);

    if (!$room) {
        sendResponse(404, [
            "success" => false,
            "message" => "Không tìm thấy phòng",
        ]);
    }

    $imageUrl = "";

    if (!empty($_FILES["image"]["name"])) {
        $uploadResult = saveUploadedImage(
            $_FILES["image"],
            __DIR__ . "/../../uploads/rooms",
            "room_" . $roomId
        );

        if (!$uploadResult["ok"]) {
            $status = strpos($uploadResult["message"], "thư mục") !== false ||
                strpos($uploadResult["message"], "lưu ảnh") !== false
                ? 500
                : 400;
            sendResponse($status, [
                "success" => false,
                "message" => $uploadResult["message"],
            ]);
        }

        $imageUrl = getProjectBaseUrl() . "/backend/uploads/rooms/" . $uploadResult["filename"];
    } else {
        $imageUrl = trim((string)($input["image_url"] ?? ""));

        if ($imageUrl === "" || strlen($imageUrl) > 255) {
            sendResponse(400, [
                "success" => false,
                "message" => "Vui lòng chọn file ảnh hoặc nhập đường dẫn ảnh hợp lệ",
            ]);
        }

        $isValidPath =
            strpos($imageUrl, "/") === 0 ||
            preg_match("#^https?://#i", $imageUrl) === 1;

        if (!$isValidPath) {
            sendResponse(400, [
                "success" => false,
                "message" => "Đường dẫn ảnh phải bắt đầu bằng / hoặc http(s)://",
            ]);
        }
    }

    if ($sortOrderRaw === "" || $sortOrderRaw === null) {
        $maxOrderStmt = $conn->prepare(
            "SELECT COALESCE(MAX(sort_order), 0) + 1 FROM room_images WHERE room_id = :room_id"
        );
        $maxOrderStmt->execute([":room_id" => $roomId]);
        $sortOrder = (int)$maxOrderStmt->fetchColumn();
    } else {
        $sortOrder = filter_var($sortOrderRaw, FILTER_VALIDATE_INT, [
            "options" => ["min_range" => 1, "max_range" => 65535],
        ]);
        if ($sortOrder === false) {
            sendResponse(400, [
                "success" => false,
                "message" => "Thứ tự hiển thị phải là số nguyên dương",
            ]);
        }
    }

    $conn->beginTransaction();

    $insertStmt = $conn->prepare(
        "INSERT INTO room_images (room_id, image_url, caption, sort_order)
         VALUES (:room_id, :image_url, :caption, :sort_order)"
    );
    $insertStmt->execute([
        ":room_id" => $roomId,
        ":image_url" => $imageUrl,
        ":caption" => $caption === "" ? null : $caption,
        ":sort_order" => $sortOrder,
    ]);

    $imageId = (int)$conn->lastInsertId();

    if ($setAsCover || empty($room["image"])) {
        $coverStmt = $conn->prepare("UPDATE rooms SET image = :image WHERE room_id = :room_id");
        $coverStmt->execute([
            ":image" => $imageUrl,
            ":room_id" => $roomId,
        ]);
    }

    $conn->commit();

    sendResponse(201, [
        "success" => true,
        "message" => "Thêm ảnh phòng thành công",
        "data" => [
            "image_id" => $imageId,
            "room_id" => $roomId,
            "image_url" => $imageUrl,
            "caption" => $caption === "" ? null : $caption,
            "sort_order" => $sortOrder,
        ],
    ]);
} catch (PDOException $e) {
    if ($conn->inTransaction()) {
        $conn->rollBack();
    }
    error_log("Admin room upload_image failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể thêm ảnh phòng",
    ]);
}
