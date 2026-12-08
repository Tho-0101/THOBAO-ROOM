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

$contractId = filter_var($data["contract_id"] ?? null, FILTER_VALIDATE_INT, [
    "options" => ["min_range" => 1],
]);
$action = trim((string)($data["action"] ?? ""));
$rejectionReason = trim((string)($data["rejection_reason"] ?? ""));

if ($contractId === false || $contractId === null) {
    sendResponse(400, [
        "success" => false,
        "message" => "ID hợp đồng không hợp lệ",
    ]);
}

if (!in_array($action, ["approve", "reject", "end"], true)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Thao tác hợp đồng không hợp lệ",
    ]);
}

if ($action === "reject" && $rejectionReason === "") {
    sendResponse(400, [
        "success" => false,
        "message" => "Vui lòng nhập lý do từ chối hợp đồng",
    ]);
}

if (strlen($rejectionReason) > 1000) {
    sendResponse(400, [
        "success" => false,
        "message" => "Lý do từ chối tối đa 1000 ký tự",
    ]);
}

try {
    $conn->beginTransaction();

    $stmt = $conn->prepare(
        "SELECT
            c.contract_id,
            c.tenant_id,
            c.room_id,
            c.start_date,
            c.end_date,
            c.deposit,
            c.status,
            t.user_id,
            r.room_number,
            r.status AS room_status
         FROM contracts AS c
         INNER JOIN tenants AS t ON c.tenant_id = t.tenant_id
         INNER JOIN rooms AS r ON c.room_id = r.room_id
         WHERE c.contract_id = :contract_id
         LIMIT 1
         FOR UPDATE"
    );
    $stmt->execute([":contract_id" => $contractId]);
    $contract = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$contract) {
        $conn->rollBack();
        sendResponse(404, [
            "success" => false,
            "message" => "Không tìm thấy hợp đồng",
        ]);
    }

    $roomId = (int)$contract["room_id"];
    $tenantId = (int)$contract["tenant_id"];
    $userId = (int)$contract["user_id"];
    $roomNumber = $contract["room_number"];

    if ($action === "approve") {
        if ($contract["status"] !== "pending") {
            $conn->rollBack();
            sendResponse(409, [
                "success" => false,
                "message" => "Chỉ có thể duyệt hợp đồng đang ở trạng thái chờ duyệt",
            ]);
        }

        if ($contract["room_status"] === "maintenance") {
            $conn->rollBack();
            sendResponse(409, [
                "success" => false,
                "message" => "Phòng {$roomNumber} đang bảo trì, không thể kích hoạt hợp đồng",
            ]);
        }

        $dupRoomStmt = $conn->prepare(
            "SELECT contract_id FROM contracts WHERE room_id = :room_id AND status = 'active' AND contract_id != :cid LIMIT 1"
        );
        $dupRoomStmt->execute([":room_id" => $roomId, ":cid" => $contractId]);
        if ($dupRoomStmt->fetch()) {
            $conn->rollBack();
            sendResponse(409, [
                "success" => false,
                "message" => "Phòng {$roomNumber} đã có hợp đồng hiệu lực khác",
            ]);
        }

        $dupTenantStmt = $conn->prepare(
            "SELECT contract_id FROM contracts WHERE tenant_id = :tenant_id AND status = 'active' AND contract_id != :cid LIMIT 1"
        );
        $dupTenantStmt->execute([":tenant_id" => $tenantId, ":cid" => $contractId]);
        if ($dupTenantStmt->fetch()) {
            $conn->rollBack();
            sendResponse(409, [
                "success" => false,
                "message" => "Người thuê này đang có hợp đồng hiệu lực khác",
            ]);
        }

        $updStmt = $conn->prepare(
            "UPDATE contracts SET status = 'active', rejection_reason = NULL WHERE contract_id = :cid"
        );
        $updStmt->execute([":cid" => $contractId]);

        $updRoomStmt = $conn->prepare("UPDATE rooms SET status = 'occupied' WHERE room_id = :room_id");
        $updRoomStmt->execute([":room_id" => $roomId]);

        createTenantNotification(
            $conn,
            $userId,
            "Hợp đồng thuê phòng {$roomNumber} đã được duyệt",
            "Hợp đồng #{$contractId} có hiệu lực từ {$contract["start_date"]} đến {$contract["end_date"]}.",
            "/tenant/contracts"
        );

        $message = "Đã duyệt và kích hoạt hợp đồng";
    } elseif ($action === "reject") {
        if ($contract["status"] !== "pending") {
            $conn->rollBack();
            sendResponse(409, [
                "success" => false,
                "message" => "Chỉ có thể từ chối hợp đồng đang chờ duyệt",
            ]);
        }

        $updStmt = $conn->prepare(
            "UPDATE contracts SET status = 'rejected', rejection_reason = :reason WHERE contract_id = :cid"
        );
        $updStmt->execute([
            ":reason" => $rejectionReason,
            ":cid" => $contractId,
        ]);

        createTenantNotification(
            $conn,
            $userId,
            "Hợp đồng thuê phòng {$roomNumber} không được duyệt",
            "Lý do: {$rejectionReason}",
            "/tenant/contracts"
        );

        $message = "Đã từ chối hợp đồng";
    } else {
        if ($contract["status"] !== "active") {
            $conn->rollBack();
            sendResponse(409, [
                "success" => false,
                "message" => "Chỉ có thể kết thúc hợp đồng đang hiệu lực",
            ]);
        }

        $updStmt = $conn->prepare(
            "UPDATE contracts SET status = 'ended' WHERE contract_id = :cid"
        );
        $updStmt->execute([":cid" => $contractId]);

        $otherActiveStmt = $conn->prepare(
            "SELECT COUNT(*) FROM contracts WHERE room_id = :room_id AND status = 'active'"
        );
        $otherActiveStmt->execute([":room_id" => $roomId]);
        if ((int)$otherActiveStmt->fetchColumn() === 0 && $contract["room_status"] !== "maintenance") {
            $updRoomStmt = $conn->prepare("UPDATE rooms SET status = 'available' WHERE room_id = :room_id");
            $updRoomStmt->execute([":room_id" => $roomId]);
        }

        createTenantNotification(
            $conn,
            $userId,
            "Hợp đồng thuê phòng {$roomNumber} đã kết thúc",
            "Hợp đồng #{$contractId} đã được chủ trọ xác nhận kết thúc.",
            "/tenant/contracts"
        );

        $message = "Đã kết thúc hợp đồng và cập nhật phòng trống";
    }

    $conn->commit();

    sendResponse(200, [
        "success" => true,
        "message" => $message,
    ]);
} catch (PDOException $e) {
    if ($conn->inTransaction()) {
        $conn->rollBack();
    }
    error_log("Admin contracts update_status failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể cập nhật trạng thái hợp đồng",
    ]);
}
