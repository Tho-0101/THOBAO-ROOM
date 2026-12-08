<?php
require_once __DIR__ . "/../auth/require_admin.php";
require_once __DIR__ . "/../helpers/notify.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ",
    ]);
}

$currentAdmin = requireAdminAuth($conn);

$data = json_decode(file_get_contents("php://input"), true);

if (!is_array($data)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Dữ liệu không hợp lệ",
    ]);
}

$resetId = filter_var($data["reset_id"] ?? null, FILTER_VALIDATE_INT, [
    "options" => ["min_range" => 1],
]);
$action = trim((string)($data["action"] ?? ""));

if ($resetId === false || $resetId === null) {
    sendResponse(400, [
        "success" => false,
        "message" => "ID yêu cầu không hợp lệ",
    ]);
}

if (!in_array($action, ["approve", "reject"], true)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Thao tác không hợp lệ",
    ]);
}

/**
 * Generate a secure 10-character temporary password containing uppercase, lowercase, and digits.
 */
function generateTemporaryPassword(int $length = 10): string
{
    $upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    $lower = "abcdefghijkmnopqrstuvwxyz";
    $digits = "23456789";
    $all = $upper . $lower . $digits;

    $chars = [
        $upper[random_int(0, strlen($upper) - 1)],
        $lower[random_int(0, strlen($lower) - 1)],
        $digits[random_int(0, strlen($digits) - 1)],
    ];

    for ($i = count($chars); $i < $length; $i++) {
        $chars[] = $all[random_int(0, strlen($all) - 1)];
    }

    for ($i = count($chars) - 1; $i > 0; $i--) {
        $j = random_int(0, $i);
        $tmp = $chars[$i];
        $chars[$i] = $chars[$j];
        $chars[$j] = $tmp;
    }

    return implode("", $chars);
}

try {
    $conn->beginTransaction();

    $stmt = $conn->prepare(
        "SELECT
            prr.reset_id,
            prr.user_id,
            prr.status,
            u.username,
            u.full_name,
            u.phone
         FROM password_reset_requests AS prr
         INNER JOIN users AS u ON prr.user_id = u.user_id
         WHERE prr.reset_id = :reset_id
         LIMIT 1
         FOR UPDATE"
    );
    $stmt->execute([":reset_id" => $resetId]);
    $resetReq = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$resetReq) {
        $conn->rollBack();
        sendResponse(404, [
            "success" => false,
            "message" => "Không tìm thấy yêu cầu đặt lại mật khẩu",
        ]);
    }

    if ($resetReq["status"] !== "pending") {
        $conn->rollBack();
        sendResponse(409, [
            "success" => false,
            "message" => "Yêu cầu này đã được xử lý trước đó",
        ]);
    }

    $adminUserId = (int)$currentAdmin["user_id"];
    $targetUserId = (int)$resetReq["user_id"];

    if ($action === "reject") {
        $updStmt = $conn->prepare(
            "UPDATE password_reset_requests
             SET status = 'rejected',
                 processed_at = NOW(),
                 processed_by = :processed_by
             WHERE reset_id = :reset_id"
        );
        $updStmt->execute([
            ":processed_by" => $adminUserId,
            ":reset_id" => $resetId,
        ]);

        $conn->commit();

        sendResponse(200, [
            "success" => true,
            "message" => "Đã từ chối yêu cầu đặt lại mật khẩu",
            "data" => [
                "reset_id" => (int)$resetId,
                "status" => "rejected",
            ],
        ]);
    } else {
        $tempPassword = generateTemporaryPassword(10);
        $passwordHash = password_hash($tempPassword, PASSWORD_BCRYPT);

        $updUserStmt = $conn->prepare(
            "UPDATE users SET password = :password WHERE user_id = :user_id"
        );
        $updUserStmt->execute([
            ":password" => $passwordHash,
            ":user_id" => $targetUserId,
        ]);

        $updReqStmt = $conn->prepare(
            "UPDATE password_reset_requests
             SET status = 'completed',
                 processed_at = NOW(),
                 processed_by = :processed_by
             WHERE reset_id = :reset_id"
        );
        $updReqStmt->execute([
            ":processed_by" => $adminUserId,
            ":reset_id" => $resetId,
        ]);

        createTenantNotification(
            $conn,
            $targetUserId,
            "Yêu cầu cấp lại mật khẩu đã được xử lý",
            "Mật khẩu tạm thời đã được cấp và gửi qua số điện thoại đã đăng ký. Vui lòng đổi lại mật khẩu mới ngay sau khi đăng nhập.",
            null
        );

        $conn->commit();

        sendResponse(200, [
            "success" => true,
            "message" => "Đã cấp mật khẩu tạm thời và cập nhật tài khoản",
            "data" => [
                "reset_id" => (int)$resetId,
                "status" => "completed",
                "username" => $resetReq["username"],
                "full_name" => $resetReq["full_name"],
                "phone" => $resetReq["phone"],
                "temporary_password" => $tempPassword,
            ],
        ]);
    }
} catch (Throwable $e) {
    if ($conn->inTransaction()) {
        $conn->rollBack();
    }
    error_log("Admin password_resets process failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể xử lý yêu cầu quên mật khẩu",
    ]);
}
