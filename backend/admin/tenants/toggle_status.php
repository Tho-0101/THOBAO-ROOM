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
$status = trim((string)($data["status"] ?? ""));

if ($tenantId === false || $tenantId === null) {
    sendResponse(400, [
        "success" => false,
        "message" => "ID người thuê không hợp lệ",
    ]);
}

if (!in_array($status, ["active", "locked"], true)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Trạng thái phải là active hoặc locked",
    ]);
}

try {
    $findStmt = $conn->prepare(
        "SELECT t.tenant_id, u.user_id, u.status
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

    $updStmt = $conn->prepare("UPDATE users SET status = :status WHERE user_id = :user_id");
    $updStmt->execute([
        ":status" => $status,
        ":user_id" => (int)$tenant["user_id"],
    ]);

    sendResponse(200, [
        "success" => true,
        "message" => $status === "locked" ? "Đã khóa tài khoản người thuê" : "Đã mở khóa tài khoản người thuê",
        "data" => [
            "tenant_id" => (int)$tenantId,
            "status" => $status,
        ],
    ]);
} catch (PDOException $e) {
    error_log("Admin tenants toggle_status failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể cập nhật trạng thái tài khoản",
    ]);
}
