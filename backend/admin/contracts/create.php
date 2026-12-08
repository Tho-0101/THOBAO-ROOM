<?php
require_once __DIR__ . "/../auth/require_admin.php";
require_once __DIR__ . "/../helpers/notify.php";
$rentalPolicy = require __DIR__ . "/../../config/rental_policy.php";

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
$roomId = filter_var($data["room_id"] ?? null, FILTER_VALIDATE_INT, [
    "options" => ["min_range" => 1],
]);
$startDate = trim((string)($data["start_date"] ?? ""));
$endDate = trim((string)($data["end_date"] ?? ""));
$status = trim((string)($data["status"] ?? "active"));
$hasDeposit = array_key_exists("deposit", $data) && $data["deposit"] !== "" && $data["deposit"] !== null;
$deposit = $hasDeposit ? filter_var($data["deposit"], FILTER_VALIDATE_FLOAT) : null;

if ($tenantId === false || $tenantId === null) {
    sendResponse(400, [
        "success" => false,
        "message" => "Vui lòng chọn người thuê hợp lệ",
    ]);
}

if ($roomId === false || $roomId === null) {
    sendResponse(400, [
        "success" => false,
        "message" => "Vui lòng chọn phòng hợp lệ",
    ]);
}

if (!in_array($status, ["pending", "active"], true)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Trạng thái khởi tạo hợp đồng chỉ có thể là pending hoặc active",
    ]);
}

$startObj = DateTimeImmutable::createFromFormat("Y-m-d", $startDate);
if (!$startObj || $startObj->format("Y-m-d") !== $startDate) {
    sendResponse(400, [
        "success" => false,
        "message" => "Ngày bắt đầu không hợp lệ (định dạng YYYY-MM-DD)",
    ]);
}

if ($endDate === "") {
    $durationMonths = (int)($rentalPolicy["duration_months"] ?? 12);
    $endObj = $startObj->modify("+{$durationMonths} months")->modify("-1 day");
    $endDate = $endObj->format("Y-m-d");
} else {
    $endObj = DateTimeImmutable::createFromFormat("Y-m-d", $endDate);
    if (!$endObj || $endObj->format("Y-m-d") !== $endDate) {
        sendResponse(400, [
            "success" => false,
            "message" => "Ngày kết thúc không hợp lệ (định dạng YYYY-MM-DD)",
        ]);
    }
}

if ($endObj <= $startObj) {
    sendResponse(400, [
        "success" => false,
        "message" => "Ngày kết thúc phải sau ngày bắt đầu",
    ]);
}

if ($hasDeposit && ($deposit === false || $deposit < 0)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Tiền cọc phải lớn hơn hoặc bằng 0",
    ]);
}

try {
    $conn->beginTransaction();

    $tenantStmt = $conn->prepare(
        "SELECT t.tenant_id, u.user_id, u.full_name, u.status
         FROM tenants AS t
         INNER JOIN users AS u ON t.user_id = u.user_id
         WHERE t.tenant_id = :tenant_id AND u.role = 'tenant'
         LIMIT 1"
    );
    $tenantStmt->execute([":tenant_id" => $tenantId]);
    $tenant = $tenantStmt->fetch(PDO::FETCH_ASSOC);

    if (!$tenant) {
        $conn->rollBack();
        sendResponse(404, [
            "success" => false,
            "message" => "Không tìm thấy người thuê",
        ]);
    }

    $roomStmt = $conn->prepare(
        "SELECT room_id, room_number, price, status
         FROM rooms
         WHERE room_id = :room_id
         LIMIT 1
         FOR UPDATE"
    );
    $roomStmt->execute([":room_id" => $roomId]);
    $room = $roomStmt->fetch(PDO::FETCH_ASSOC);

    if (!$room) {
        $conn->rollBack();
        sendResponse(404, [
            "success" => false,
            "message" => "Không tìm thấy phòng",
        ]);
    }

    if ($room["status"] === "maintenance") {
        $conn->rollBack();
        sendResponse(409, [
            "success" => false,
            "message" => "Phòng đang bảo trì, không thể lập hợp đồng mới",
        ]);
    }

    $activeRoomStmt = $conn->prepare(
        "SELECT contract_id FROM contracts WHERE room_id = :room_id AND status = 'active' LIMIT 1"
    );
    $activeRoomStmt->execute([":room_id" => $roomId]);
    if ($activeRoomStmt->fetch()) {
        $conn->rollBack();
        sendResponse(409, [
            "success" => false,
            "message" => "Phòng {$room["room_number"]} đang có hợp đồng hiệu lực, không thể cho thuê trùng",
        ]);
    }

    if ($status === "active") {
        $activeTenantStmt = $conn->prepare(
            "SELECT contract_id FROM contracts WHERE tenant_id = :tenant_id AND status = 'active' LIMIT 1"
        );
        $activeTenantStmt->execute([":tenant_id" => $tenantId]);
        if ($activeTenantStmt->fetch()) {
            $conn->rollBack();
            sendResponse(409, [
                "success" => false,
                "message" => "Người thuê này đang có hợp đồng hiệu lực ở phòng khác",
            ]);
        }
    }

    $depositMonths = (int)($rentalPolicy["deposit_months"] ?? 2);
    $finalDeposit = $hasDeposit
        ? round((float)$deposit, 0)
        : round((float)$room["price"] * $depositMonths, 0);

    $insertStmt = $conn->prepare(
        "INSERT INTO contracts (tenant_id, room_id, start_date, end_date, deposit, status)
         VALUES (:tenant_id, :room_id, :start_date, :end_date, :deposit, :status)"
    );
    $insertStmt->execute([
        ":tenant_id" => $tenantId,
        ":room_id" => $roomId,
        ":start_date" => $startDate,
        ":end_date" => $endDate,
        ":deposit" => $finalDeposit,
        ":status" => $status,
    ]);

    $contractId = (int)$conn->lastInsertId();

    if ($status === "active") {
        $updRoomStmt = $conn->prepare(
            "UPDATE rooms SET status = 'occupied' WHERE room_id = :room_id"
        );
        $updRoomStmt->execute([":room_id" => $roomId]);

        createTenantNotification(
            $conn,
            (int)$tenant["user_id"],
            "Hợp đồng thuê phòng {$room["room_number"]} đã được kích hoạt",
            "Hợp đồng #{$contractId} có hiệu lực từ {$startDate} đến {$endDate}. Tiền cọc: " . number_format($finalDeposit, 0, ",", ".") . "đ.",
            "/tenant/contracts"
        );
    }

    $conn->commit();

    sendResponse(201, [
        "success" => true,
        "message" => $status === "active"
            ? "Tạo và kích hoạt hợp đồng thành công"
            : "Đã tạo hợp đồng ở trạng thái chờ duyệt",
        "data" => [
            "contract_id" => $contractId,
            "start_date" => $startDate,
            "end_date" => $endDate,
            "deposit" => $finalDeposit,
            "status" => $status,
        ],
    ]);
} catch (PDOException $e) {
    if ($conn->inTransaction()) {
        $conn->rollBack();
    }
    error_log("Admin contracts create failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể tạo hợp đồng thuê phòng",
    ]);
}
