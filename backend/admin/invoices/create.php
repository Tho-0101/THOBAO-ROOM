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
$billingMonthInput = trim((string)($data["billing_month"] ?? ""));
$electricityAmount = filter_var($data["electricity_amount"] ?? null, FILTER_VALIDATE_FLOAT);
$dueDateInput = trim((string)($data["due_date"] ?? ""));

if ($contractId === false || $contractId === null) {
    sendResponse(400, [
        "success" => false,
        "message" => "Vui lòng chọn hợp đồng / phòng hợp lệ",
    ]);
}

if (preg_match("/^(\d{4}-\d{2})(?:-\d{2})?$/", $billingMonthInput, $m)) {
    $billingYm = $m[1];
    $billingDate = $billingYm . "-01";
    $monthCheck = DateTimeImmutable::createFromFormat("Y-m-d", $billingDate);
    if (!$monthCheck || $monthCheck->format("Y-m-d") !== $billingDate) {
        sendResponse(400, [
            "success" => false,
            "message" => "Tháng lập hóa đơn không hợp lệ",
        ]);
    }
} else {
    sendResponse(400, [
        "success" => false,
        "message" => "Tháng lập hóa đơn phải có định dạng YYYY-MM",
    ]);
}

if ($electricityAmount === false || $electricityAmount < 0) {
    sendResponse(400, [
        "success" => false,
        "message" => "Tiền điện phải lớn hơn hoặc bằng 0",
    ]);
}

if ($dueDateInput === "") {
    $dueDate = $monthCheck->modify("+1 month")->format("Y-m-05");
} else {
    $dueObj = DateTimeImmutable::createFromFormat("Y-m-d", $dueDateInput);
    if (!$dueObj || $dueObj->format("Y-m-d") !== $dueDateInput) {
        sendResponse(400, [
            "success" => false,
            "message" => "Hạn thanh toán không hợp lệ (YYYY-MM-DD)",
        ]);
    }
    $dueDate = $dueDateInput;
}

const FEE_WATER = 200000;
const FEE_CLEANING = 50000;
const FEE_PARKING = 150000;

try {
    $conn->beginTransaction();

    $contractStmt = $conn->prepare(
        "SELECT
            c.contract_id,
            c.status AS contract_status,
            r.room_number,
            r.price AS room_price,
            t.user_id,
            u.full_name
         FROM contracts AS c
         INNER JOIN rooms AS r ON c.room_id = r.room_id
         INNER JOIN tenants AS t ON c.tenant_id = t.tenant_id
         INNER JOIN users AS u ON t.user_id = u.user_id
         WHERE c.contract_id = :contract_id
         LIMIT 1"
    );
    $contractStmt->execute([":contract_id" => $contractId]);
    $contract = $contractStmt->fetch(PDO::FETCH_ASSOC);

    if (!$contract) {
        $conn->rollBack();
        sendResponse(404, [
            "success" => false,
            "message" => "Không tìm thấy hợp đồng",
        ]);
    }

    if ($contract["contract_status"] !== "active") {
        $conn->rollBack();
        sendResponse(409, [
            "success" => false,
            "message" => "Chỉ có thể lập hóa đơn cho hợp đồng đang hiệu lực",
        ]);
    }

    $dupStmt = $conn->prepare(
        "SELECT invoice_id
         FROM invoices
         WHERE contract_id = :contract_id
            AND DATE_FORMAT(billing_month, '%Y-%m') = :billing_ym
         LIMIT 1
         FOR UPDATE"
    );
    $dupStmt->execute([
        ":contract_id" => $contractId,
        ":billing_ym" => $billingYm,
    ]);
    if ($dupStmt->fetch()) {
        $conn->rollBack();
        sendResponse(409, [
            "success" => false,
            "message" => "Phòng {$contract["room_number"]} đã có hóa đơn cho tháng {$billingYm}, không thể tạo trùng",
        ]);
    }

    $roomAmount = round((float)$contract["room_price"], 0);
    $elecAmount = round((float)$electricityAmount, 0);
    $totalAmount = $roomAmount + $elecAmount + FEE_WATER + FEE_CLEANING + FEE_PARKING;

    $insertInvStmt = $conn->prepare(
        "INSERT INTO invoices (contract_id, billing_month, total_amount, status, due_date)
         VALUES (:contract_id, :billing_month, :total_amount, 'unpaid', :due_date)"
    );
    $insertInvStmt->execute([
        ":contract_id" => $contractId,
        ":billing_month" => $billingDate,
        ":total_amount" => $totalAmount,
        ":due_date" => $dueDate,
    ]);

    $invoiceId = (int)$conn->lastInsertId();

    $details = [
        ["room", $roomAmount],
        ["electricity", $elecAmount],
        ["water", FEE_WATER],
        ["cleaning", FEE_CLEANING],
        ["parking", FEE_PARKING],
    ];

    $insertDetailStmt = $conn->prepare(
        "INSERT INTO invoice_details (invoice_id, fee_type, amount)
         VALUES (:invoice_id, :fee_type, :amount)"
    );
    foreach ($details as [$feeType, $amount]) {
        $insertDetailStmt->execute([
            ":invoice_id" => $invoiceId,
            ":fee_type" => $feeType,
            ":amount" => $amount,
        ]);
    }

    $monthLabel = $monthCheck->format("m/Y");
    $formattedTotal = number_format($totalAmount, 0, ",", ".") . "đ";
    createTenantNotification(
        $conn,
        (int)$contract["user_id"],
        "Hóa đơn tháng {$monthLabel} - Phòng {$contract["room_number"]}",
        "Hóa đơn #{$invoiceId} tháng {$monthLabel} đã được lập với tổng số tiền {$formattedTotal}. Hạn thanh toán: {$dueDate}.",
        "/tenant/invoices"
    );

    $conn->commit();

    sendResponse(201, [
        "success" => true,
        "message" => "Lập hóa đơn thành công và đã gửi thông báo cho người thuê",
        "data" => [
            "invoice_id" => $invoiceId,
            "total_amount" => $totalAmount,
        ],
    ]);
} catch (PDOException $e) {
    if ($conn->inTransaction()) {
        $conn->rollBack();
    }
    error_log("Admin invoices create failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể lập hóa đơn",
    ]);
}
