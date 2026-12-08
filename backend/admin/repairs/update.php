<?php
require_once __DIR__ . "/../auth/require_admin.php";
require_once __DIR__ . "/../helpers/notify.php";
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

$repairId = filter_var($input["repair_id"] ?? null, FILTER_VALIDATE_INT, [
    "options" => ["min_range" => 1],
]);
$status = trim((string)($input["status"] ?? ""));
$adminNote = trim((string)($input["admin_note"] ?? ""));

if ($repairId === false || $repairId === null) {
    sendResponse(400, [
        "success" => false,
        "message" => "ID yêu cầu sửa chữa không hợp lệ",
    ]);
}

if (!in_array($status, ["pending", "processing", "completed"], true)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Trạng thái sửa chữa không hợp lệ",
    ]);
}

if (strlen($adminNote) > 2000) {
    sendResponse(400, [
        "success" => false,
        "message" => "Phản hồi tối đa 2000 ký tự",
    ]);
}

try {
    $findStmt = $conn->prepare(
        "SELECT
            rr.repair_id,
            rr.title,
            rr.status,
            rr.resolved_image_path,
            rr.completed_at,
            r.room_number,
            t.user_id
         FROM repair_requests AS rr
         INNER JOIN contracts AS c ON rr.contract_id = c.contract_id
         INNER JOIN tenants AS t ON c.tenant_id = t.tenant_id
         INNER JOIN rooms AS r ON c.room_id = r.room_id
         WHERE rr.repair_id = :repair_id
         LIMIT 1"
    );
    $findStmt->execute([":repair_id" => $repairId]);
    $repair = $findStmt->fetch(PDO::FETCH_ASSOC);

    if (!$repair) {
        sendResponse(404, [
            "success" => false,
            "message" => "Không tìm thấy yêu cầu sửa chữa",
        ]);
    }

    $resolvedImagePath = $repair["resolved_image_path"];

    if (!empty($_FILES["resolved_image"]["name"])) {
        $uploadResult = saveUploadedImage(
            $_FILES["resolved_image"],
            __DIR__ . "/../../uploads/repairs",
            "resolved_" . $repairId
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

        $resolvedImagePath = "uploads/repairs/" . $uploadResult["filename"];
    }

    $conn->beginTransaction();

    $completedAtSql = $status === "completed"
        ? ($repair["completed_at"] ? ":completed_at" : "NOW()")
        : "NULL";

    $updSql = "UPDATE repair_requests
               SET status = :status,
                   admin_note = :admin_note,
                   resolved_image_path = :resolved_image_path,
                   completed_at = {$completedAtSql}
               WHERE repair_id = :repair_id";

    $params = [
        ":status" => $status,
        ":admin_note" => $adminNote === "" ? null : $adminNote,
        ":resolved_image_path" => $resolvedImagePath,
        ":repair_id" => $repairId,
    ];
    if ($status === "completed" && $repair["completed_at"]) {
        $params[":completed_at"] = $repair["completed_at"];
    }

    $updStmt = $conn->prepare($updSql);
    $updStmt->execute($params);

    $previousStatus = $repair["status"];
    $roomNumber = $repair["room_number"];
    $userId = (int)$repair["user_id"];
    $title = $repair["title"];

    if ($status === "processing" && $previousStatus !== "processing") {
        $noteSuffix = $adminNote !== "" ? " Ghi chú: {$adminNote}" : "";
        createTenantNotification(
            $conn,
            $userId,
            "Đã tiếp nhận sửa chữa - Phòng {$roomNumber}",
            "Yêu cầu \"{$title}\" đã được tiếp nhận và đang xử lý.{$noteSuffix}",
            "/tenant/repairs"
        );
    } elseif ($status === "completed" && $previousStatus !== "completed") {
        $noteSuffix = $adminNote !== "" ? " Phản hồi: {$adminNote}" : "";
        createTenantNotification(
            $conn,
            $userId,
            "Hoàn thành sửa chữa - Phòng {$roomNumber}",
            "Yêu cầu \"{$title}\" đã được xử lý hoàn thành.{$noteSuffix}",
            "/tenant/repairs"
        );
    }

    $conn->commit();

    sendResponse(200, [
        "success" => true,
        "message" => "Cập nhật yêu cầu sửa chữa thành công",
    ]);
} catch (PDOException $e) {
    if ($conn->inTransaction()) {
        $conn->rollBack();
    }
    error_log("Admin repairs update failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể cập nhật yêu cầu sửa chữa",
    ]);
}
