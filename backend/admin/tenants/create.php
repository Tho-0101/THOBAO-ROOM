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

$username = trim((string)($data["username"] ?? ""));
$password = (string)($data["password"] ?? "");
$fullName = trim((string)($data["full_name"] ?? ""));
$email = trim((string)($data["email"] ?? ""));
$phone = trim((string)($data["phone"] ?? ""));
$cccd = trim((string)($data["cccd"] ?? ""));
$address = trim((string)($data["address"] ?? ""));
$note = trim((string)($data["note"] ?? ""));

if (!preg_match("/^[a-zA-Z0-9._-]{3,50}$/", $username)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Tên đăng nhập từ 3–50 ký tự, chỉ gồm chữ, số, dấu chấm, gạch dưới hoặc gạch ngang",
    ]);
}

if (strlen($password) < 6 || strlen($password) > 128) {
    sendResponse(400, [
        "success" => false,
        "message" => "Mật khẩu phải từ 6 đến 128 ký tự",
    ]);
}

if ($fullName === "" || strlen($fullName) > 100) {
    sendResponse(400, [
        "success" => false,
        "message" => "Vui lòng nhập họ tên hợp lệ (tối đa 100 ký tự)",
    ]);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 100) {
    sendResponse(400, [
        "success" => false,
        "message" => "Email không hợp lệ",
    ]);
}

if ($phone !== "" && strlen($phone) > 20) {
    sendResponse(400, [
        "success" => false,
        "message" => "Số điện thoại tối đa 20 ký tự",
    ]);
}

if ($cccd !== "" && strlen($cccd) > 20) {
    sendResponse(400, [
        "success" => false,
        "message" => "Số CCCD tối đa 20 ký tự",
    ]);
}

if ($address !== "" && strlen($address) > 255) {
    sendResponse(400, [
        "success" => false,
        "message" => "Địa chỉ tối đa 255 ký tự",
    ]);
}

if (strlen($note) > 2000) {
    sendResponse(400, [
        "success" => false,
        "message" => "Ghi chú tối đa 2000 ký tự",
    ]);
}

try {
    $dupUserStmt = $conn->prepare(
        "SELECT user_id, username, email
         FROM users
         WHERE username = :username OR email = :email
         LIMIT 1"
    );
    $dupUserStmt->execute([
        ":username" => $username,
        ":email" => $email,
    ]);
    $existing = $dupUserStmt->fetch(PDO::FETCH_ASSOC);

    if ($existing) {
        $msg = strcasecmp($existing["username"], $username) === 0
            ? "Tên đăng nhập đã tồn tại trong hệ thống"
            : "Email đã được sử dụng bởi tài khoản khác";
        sendResponse(409, [
            "success" => false,
            "message" => $msg,
        ]);
    }

    $passwordHash = password_hash($password, PASSWORD_BCRYPT);

    $conn->beginTransaction();

    $insertUserStmt = $conn->prepare(
        "INSERT INTO users (username, password, full_name, email, phone, role, status)
         VALUES (:username, :password, :full_name, :email, :phone, 'tenant', 'active')"
    );
    $insertUserStmt->execute([
        ":username" => $username,
        ":password" => $passwordHash,
        ":full_name" => $fullName,
        ":email" => $email,
        ":phone" => $phone === "" ? null : $phone,
    ]);

    $userId = (int)$conn->lastInsertId();

    $insertTenantStmt = $conn->prepare(
        "INSERT INTO tenants (user_id, cccd, address, note)
         VALUES (:user_id, :cccd, :address, :note)"
    );
    $insertTenantStmt->execute([
        ":user_id" => $userId,
        ":cccd" => $cccd === "" ? null : $cccd,
        ":address" => $address === "" ? null : $address,
        ":note" => $note === "" ? null : $note,
    ]);

    $tenantId = (int)$conn->lastInsertId();

    $conn->commit();

    sendResponse(201, [
        "success" => true,
        "message" => "Tạo tài khoản người thuê thành công",
        "data" => [
            "tenant_id" => $tenantId,
            "user_id" => $userId,
            "username" => $username,
            "full_name" => $fullName,
            "email" => $email,
            "phone" => $phone === "" ? null : $phone,
            "cccd" => $cccd === "" ? null : $cccd,
            "address" => $address === "" ? null : $address,
            "note" => $note === "" ? null : $note,
            "status" => "active",
        ],
    ]);
} catch (PDOException $e) {
    if ($conn->inTransaction()) {
        $conn->rollBack();
    }
    error_log("Admin tenants create failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể tạo tài khoản người thuê",
    ]);
}
