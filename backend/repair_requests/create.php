<?php

/* CREATE REPAIR REQUEST */

require_once __DIR__ . "/../auth/session.php";
require_once __DIR__ . "/../config/database.php";

/* CHECK METHOD */

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ"
    ]);
}

/* CHECK LOGIN */

if (
    empty($_SESSION["user_id"]) ||
    ($_SESSION["role"] ?? "") !== "tenant"
) {
    sendResponse(401, [
        "success" => false,
        "message" => "Vui lòng đăng nhập"
    ]);
}

/* CHECK CSRF */

$csrfToken = $_SERVER["HTTP_X_CSRF_TOKEN"] ?? "";
$savedToken = $_SESSION["repair_csrf"] ?? "";

if (
    $savedToken === "" ||
    !hash_equals($savedToken, $csrfToken)
) {
    sendResponse(403, [
        "success" => false,
        "message" => "Phiên gửi yêu cầu không hợp lệ. Vui lòng tải lại trang."
    ]);
}

/* READ INPUT */

$category = trim((string)($_POST["category"] ?? ""));
$title = trim((string)($_POST["title"] ?? ""));
$description = trim((string)($_POST["description"] ?? ""));

/* VALIDATE TEXT */

$allowedCategories = [
    "electricity",
    "water",
    "furniture",
    "internet",
    "other"
];

if (!in_array($category, $allowedCategories, true)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Loại sự cố không hợp lệ"
    ]);
}

if (mb_strlen($title) < 5 || mb_strlen($title) > 150) {
    sendResponse(400, [
        "success" => false,
        "message" => "Tiêu đề phải có từ 5 đến 150 ký tự"
    ]);
}

if (mb_strlen($description) < 10 || mb_strlen($description) > 2000) {
    sendResponse(400, [
        "success" => false,
        "message" => "Mô tả phải có từ 10 đến 2000 ký tự"
    ]);
}

/* HANDLE IMAGE */

$imagePath = null;

if (
    isset($_FILES["image"]) &&
    ($_FILES["image"]["error"] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE
) {
    if ($_FILES["image"]["error"] !== UPLOAD_ERR_OK) {
        sendResponse(400, [
            "success" => false,
            "message" => "Không thể tải ảnh lên"
        ]);
    }

    if ($_FILES["image"]["size"] > 5 * 1024 * 1024) {
        sendResponse(400, [
            "success" => false,
            "message" => "Ảnh không được vượt quá 5MB"
        ]);
    }

    $tmpName = $_FILES["image"]["tmp_name"];

    $finfo = finfo_open(FILEINFO_MIME_TYPE);
    $mimeType = finfo_file($finfo, $tmpName);
    finfo_close($finfo);

    $allowedMimeTypes = [
        "image/jpeg" => "jpg",
        "image/png" => "png",
        "image/webp" => "webp"
    ];

    if (!isset($allowedMimeTypes[$mimeType])) {
        sendResponse(400, [
            "success" => false,
            "message" => "Chỉ hỗ trợ ảnh JPG, PNG hoặc WEBP"
        ]);
    }

    $extension = $allowedMimeTypes[$mimeType];

    $uploadDir = __DIR__ . "/../uploads/repairs";

    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0777, true);
    }

    $fileName = "repair_" . date("Ymd_His") . "_" . bin2hex(random_bytes(6)) . "." . $extension;
    $targetPath = $uploadDir . "/" . $fileName;

    if (!move_uploaded_file($tmpName, $targetPath)) {
        sendResponse(500, [
            "success" => false,
            "message" => "Không thể lưu ảnh tải lên"
        ]);
    }

    $imagePath = "uploads/repairs/" . $fileName;
}

/* FIND ACTIVE CONTRACT */

try {
    $userId = (int)$_SESSION["user_id"];

    $contractSql = "
        SELECT
            c.contract_id,
            r.room_number
        FROM contracts AS c
        INNER JOIN tenants AS t
            ON c.tenant_id = t.tenant_id
        INNER JOIN users AS u
            ON t.user_id = u.user_id
        INNER JOIN rooms AS r
            ON c.room_id = r.room_id
        WHERE u.user_id = :user_id
            AND u.role = 'tenant'
            AND u.status = 'active'
            AND c.status = 'active'
            AND (
                c.start_date IS NULL
                OR c.start_date <= CURDATE()
            )
            AND (
                c.end_date IS NULL
                OR c.end_date >= CURDATE()
            )
        ORDER BY c.contract_id DESC
        LIMIT 1
    ";

    $contractStmt = $conn->prepare($contractSql);

    $contractStmt->execute([
        ":user_id" => $userId
    ]);

    $contract = $contractStmt->fetch(PDO::FETCH_ASSOC);

    if (!$contract) {
        sendResponse(403, [
            "success" => false,
            "message" => "Bạn chưa có hợp đồng thuê phòng đang hiệu lực"
        ]);
    }

    /* INSERT REQUEST */

    $insertSql = "
        INSERT INTO repair_requests (
            contract_id,
            category,
            title,
            description,
            image_path,
            status
        ) VALUES (
            :contract_id,
            :category,
            :title,
            :description,
            :image_path,
            'pending'
        )
    ";

    $stmt = $conn->prepare($insertSql);

    $stmt->execute([
        ":contract_id" => $contract["contract_id"],
        ":category" => $category,
        ":title" => $title,
        ":description" => $description,
        ":image_path" => $imagePath
    ]);

    $repairId = (int)$conn->lastInsertId();

    sendResponse(201, [
        "success" => true,
        "message" => "Gửi yêu cầu sửa chữa thành công",
        "data" => [
            "repair_id" => $repairId,
            "room_number" => $contract["room_number"],
            "status" => "pending",
            "image_path" => $imagePath
        ]
    ]);

} catch (Throwable $e) {
    error_log($e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể gửi yêu cầu sửa chữa"
    ]);
}
?>