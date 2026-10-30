
<?php

/* MY INVOICES API */

require_once __DIR__ . "/../auth/session.php";
require_once __DIR__ . "/../config/database.php";

/* CHECK METHOD */

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ"
    ]);
}

/* CHECK LOGIN */

if (
    empty($_SESSION["user_id"]) ||
    ($_SESSION["role"] ?? "") !== "tenant"
) {
    sendResponse(401, [
        "success" => false,
        "message" => "Vui lòng đăng nhập"
    ]);
}

/* GET INVOICES */

try {
    $userId = (int)$_SESSION["user_id"];

    $sql = "SELECT
                i.invoice_id,
                i.billing_month,
                i.total_amount,
                i.status AS invoice_status,
                i.due_date,
                i.paid_at,

                r.room_id,
                r.room_number,
                r.floor,

                u.full_name,

                d.fee_type,
                d.amount

            FROM invoices AS i

            INNER JOIN contracts AS c
                ON i.contract_id = c.contract_id

            INNER JOIN tenants AS t
                ON c.tenant_id = t.tenant_id

            INNER JOIN users AS u
                ON t.user_id = u.user_id

            INNER JOIN rooms AS r
                ON c.room_id = r.room_id

            LEFT JOIN invoice_details AS d
                ON i.invoice_id = d.invoice_id

            WHERE u.user_id = :user_id
                AND u.role = 'tenant'
                AND u.status = 'active'

            ORDER BY
                i.billing_month DESC,
                i.invoice_id DESC,
                FIELD(
                    d.fee_type,
                    'room',
                    'electricity',
                    'water',
                    'cleaning',
                    'parking'
                )";

    $stmt = $conn->prepare($sql);

    $stmt->execute([
        ":user_id" => $userId
    ]);

    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

    /* GROUP INVOICES */

    $invoices = [];

    foreach ($rows as $row) {
        $invoiceId = (int)$row["invoice_id"];

        if (!isset($invoices[$invoiceId])) {
            $invoices[$invoiceId] = [
                "invoice_id" => $invoiceId,
                "billing_month" => $row["billing_month"],
                "total_amount" => (float)$row["total_amount"],
                "status" => $row["invoice_status"],
                "due_date" => $row["due_date"],
                "paid_at" => $row["paid_at"],

                "room_id" => (int)$row["room_id"],
                "room_number" => $row["room_number"],
                "floor" => (int)$row["floor"],
                "full_name" => $row["full_name"],

                "details" => []
            ];
        }

        if ($row["fee_type"] !== null) {
            $invoices[$invoiceId]["details"][] = [
                "fee_type" => $row["fee_type"],
                "amount" => (float)$row["amount"]
            ];
        }
    }

    /* RESPONSE */

    sendResponse(200, [
        "success" => true,
        "message" => "Lấy danh sách hóa đơn thành công",
        "data" => array_values($invoices)
    ]);

} catch (PDOException $e) {
    error_log($e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể tải hóa đơn"
    ]);
}

?>
