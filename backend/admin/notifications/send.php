<?php
require_once __DIR__ . "/../auth/require_admin.php";
require_once __DIR__ . "/../helpers/notify.php";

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

$mode = trim((string)($data["mode"] ?? "single"));
$userId = filter_var($data["user_id"] ?? null, FILTER_VALIDATE_INT, [
    "options" => ["min_range" => 1],
]);
$title = trim((string)($data["title"] ?? ""));
$content = trim((string)($data["content"] ?? ""));
$targetPathRaw = trim((string)($data["target_path"] ?? ""));

if (!in_array($mode, ["single", "all"], true)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Chế độ gửi thông báo không hợp lệ",
    ]);
}

if ($title === "" || mb_strlen($title, "UTF-8") > 150) {
    sendResponse(400, [
        "success" => false,
        "message" => "Tiêu đề không được để trống và tối đa 150 ký tự",
    ]);
}

if ($content === "" || mb_strlen($content, "UTF-8") > 5000) {
    sendResponse(400, [
        "success" => false,
        "message" => "Nội dung thông báo không được để trống và tối đa 5000 ký tự",
    ]);
}

$allowedTargetPaths = ["", "/tenant/invoices", "/tenant/repairs", "/tenant/contracts"];
if (!in_array($targetPathRaw, $allowedTargetPaths, true)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Đường dẫn target_path không hợp lệ",
    ]);
}
$targetPath = $targetPathRaw === "" ? null : $targetPathRaw;

try {
    if ($mode === "single") {
        if ($userId === false || $userId === null) {
            sendResponse(400, [
                "success" => false,
                "message" => "Vui lòng chọn người thuê nhận thông báo",
            ]);
        }

        $userStmt = $conn->prepare(
            "SELECT user_id, full_name
             FROM users
             WHERE user_id = :user_id
                AND role = 'tenant'
                AND status = 'active'
             LIMIT 1"
        );
        $userStmt->execute([":user_id" => $userId]);
        $recipient = $userStmt->fetch(PDO::FETCH_ASSOC);

        if (!$recipient) {
            sendResponse(404, [
                "success" => false,
                "message" => "Không tìm thấy tài khoản người thuê đang hoạt động",
            ]);
        }

        createTenantNotification($conn, (int)$recipient["user_id"], $title, $content, $targetPath);

        sendResponse(201, [
            "success" => true,
            "message" => "Đã gửi thông báo tới {$recipient["full_name"]}",
            "data" => ["sent_count" => 1],
        ]);
    } else {
        $usersStmt = $conn->query(
            "SELECT user_id FROM users WHERE role = 'tenant' AND status = 'active'"
        );
        $recipientIds = $usersStmt->fetchAll(PDO::FETCH_COLUMN);

        if (empty($recipientIds)) {
            sendResponse(400, [
                "success" => false,
                "message" => "Không có người thuê đang hoạt động nào để gửi thông báo",
            ]);
        }

        $conn->beginTransaction();
        foreach ($recipientIds as $recipientId) {
            createTenantNotification($conn, (int)$recipientId, $title, $content, $targetPath);
        }
        $conn->commit();

        $sentCount = count($recipientIds);

        sendResponse(201, [
            "success" => true,
            "message" => "Đã gửi thông báo chung tới {$sentCount} người thuê đang hoạt động",
            "data" => ["sent_count" => $sentCount],
        ]);
    }
} catch (PDOException $e) {
    if ($conn->inTransaction()) {
        $conn->rollBack();
    }
    error_log("Admin notifications send failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể gửi thông báo",
    ]);
}
