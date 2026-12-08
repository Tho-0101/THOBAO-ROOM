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

$invoiceId = filter_var($data["invoice_id"] ?? null, FILTER_VALIDATE_INT, [
    "options" => ["min_range" => 1],
]);

if ($invoiceId === false || $invoiceId === null) {
    sendResponse(400, [
        "success" => false,
        "message" => "ID hóa đơn không hợp lệ",
    ]);
}

try {
    $conn->beginTransaction();

    $stmt = $conn->prepare(
        "SELECT
            i.invoice_id,
            i.billing_month,
            i.total_amount,
            i.status,
            r.room_number,
            t.user_id
         FROM invoices AS i
         INNER JOIN contracts AS c ON i.contract_id = c.contract_id
         INNER JOIN tenants AS t ON c.tenant_id = t.tenant_id
         INNER JOIN rooms AS r ON c.room_id = r.room_id
         WHERE i.invoice_id = :invoice_id
         LIMIT 1
         FOR UPDATE"
    );
    $stmt->execute([":invoice_id" => $invoiceId]);
    $invoice = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$invoice) {
        $conn->rollBack();
        sendResponse(404, [
            "success" => false,
            "message" => "Không tìm thấy hóa đơn",
        ]);
    }

    if ($invoice["status"] === "paid") {
        $conn->rollBack();
        sendResponse(409, [
            "success" => false,
            "message" => "Hóa đơn này đã được xác nhận thanh toán trước đó",
        ]);
    }

    $updStmt = $conn->prepare(
        "UPDATE invoices
         SET status = 'paid',
             paid_at = NOW()
         WHERE invoice_id = :invoice_id"
    );
    $updStmt->execute([":invoice_id" => $invoiceId]);

    $monthObj = DateTimeImmutable::createFromFormat("Y-m-d", $invoice["billing_month"]);
    $monthLabel = $monthObj ? $monthObj->format("m/Y") : $invoice["billing_month"];
    $formattedTotal = number_format((float)$invoice["total_amount"], 0, ",", ".") . "đ";

    createTenantNotification(
        $conn,
        (int)$invoice["user_id"],
        "Xác nhận thanh toán hóa đơn tháng {$monthLabel}",
        "Chủ trọ đã xác nhận nhận đủ {$formattedTotal} cho hóa đơn #{$invoiceId} (Phòng {$invoice["room_number"]}).",
        "/tenant/invoices"
    );

    $conn->commit();

    sendResponse(200, [
        "success" => true,
        "message" => "Đã xác nhận thanh toán hóa đơn và gửi thông báo cho người thuê",
    ]);
} catch (PDOException $e) {
    if ($conn->inTransaction()) {
        $conn->rollBack();
    }
    error_log("Admin invoices mark_paid failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể xác nhận thanh toán hóa đơn",
    ]);
}
