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

$tenantId = filter_var($data["tenant_id"] ?? null, FILTER_VALIDATE_INT, [
    "options" => ["min_range" => 1],
]);
$fullName = trim((string)($data["full_name"] ?? ""));
$email = trim((string)($data["email"] ?? ""));
$phone = trim((string)($data["phone"] ?? ""));
$cccd = trim((string)($data["cccd"] ?? ""));
$address = trim((string)($data["address"] ?? ""));
$note = trim((string)($data["note"] ?? ""));

if ($tenantId === false || $tenantId === null) {
    sendResponse(400, [
        "success" => false,
        "message" => "ID người thuê không hợp lệ",
    ]);
}

if ($fullName === "" || strlen($fullName) > 100) {
    sendResponse(400, [
        "success" => false,
        "message" => "Họ tên không hợp lệ (tối đa 100 ký tự)",
    ]);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 100) {
    sendResponse(400, [
        "success" => false,
        "message" => "Email không hợp lệ",
    ]);
}

if (strlen($phone) > 20 || strlen($cccd) > 20 || strlen($address) > 255 || strlen($note) > 2000) {
    sendResponse(400, [
        "success" => false,
        "message" => "Thông tin nhập vào vượt quá độ dài cho phép",
    ]);
}

try {
    $findStmt = $conn->prepare(
        "SELECT t.tenant_id, t.user_id
         FROM tenants AS t
         INNER JOIN users AS u ON t.user_id = u.user_id
         WHERE t.tenant_id = :tenant_id AND u.role = 'tenant'
         LIMIT 1"
    );
    $findStmt->execute([":tenant_id" => $tenantId]);
    $tenant = $findStmt->fetch(PDO::FETCH_ASSOC);

    if (!$tenant) {
        sendResponse(404, [
            "success" => false,
            "message" => "Không tìm thấy người thuê",
        ]);
    }

    $userId = (int)$tenant["user_id"];

    $dupEmailStmt = $conn->prepare(
        "SELECT user_id FROM users WHERE email = :email AND user_id != :user_id LIMIT 1"
    );
    $dupEmailStmt->execute([
        ":email" => $email,
        ":user_id" => $userId,
    ]);
    if ($dupEmailStmt->fetch()) {
        sendResponse(409, [
            "success" => false,
            "message" => "Email đã được sử dụng bởi tài khoản khác",
        ]);
    }

    $conn->beginTransaction();

    $updUserStmt = $conn->prepare(
        "UPDATE users
         SET full_name = :full_name,
             email = :email,
             phone = :phone
         WHERE user_id = :user_id"
    );
    $updUserStmt->execute([
        ":full_name" => $fullName,
        ":email" => $email,
        ":phone" => $phone === "" ? null : $phone,
        ":user_id" => $userId,
    ]);

    $updTenantStmt = $conn->prepare(
        "UPDATE tenants
         SET cccd = :cccd,
             address = :address,
             note = :note
         WHERE tenant_id = :tenant_id"
    );
    $updTenantStmt->execute([
        ":cccd" => $cccd === "" ? null : $cccd,
        ":address" => $address === "" ? null : $address,
        ":note" => $note === "" ? null : $note,
        ":tenant_id" => $tenantId,
    ]);

    $conn->commit();

    sendResponse(200, [
        "success" => true,
        "message" => "Cập nhật thông tin người thuê thành công",
    ]);
} catch (PDOException $e) {
    if ($conn->inTransaction()) {
        $conn->rollBack();
    }
    error_log("Admin tenants update failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể cập nhật thông tin người thuê",
    ]);
}
