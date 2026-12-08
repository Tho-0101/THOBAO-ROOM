<?php
require_once __DIR__ . "/../auth/require_admin.php";

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ",
    ]);
}

requireAdminAuth($conn);

$statusParam = trim((string)($_GET["status"] ?? ""));
$monthParam = trim((string)($_GET["month"] ?? ""));
$roomIdParam = $_GET["room_id"] ?? "";
$searchParam = trim((string)($_GET["search"] ?? ""));

$whereClauses = [];
$params = [];

if ($statusParam !== "") {
    if (!in_array($statusParam, ["unpaid", "paid"], true)) {
        sendResponse(400, [
            "success" => false,
            "message" => "Trạng thái hóa đơn không hợp lệ",
        ]);
    }
    $whereClauses[] = "i.status = :status";
    $params[":status"] = $statusParam;
}

if ($monthParam !== "") {
    if (!preg_match("/^\d{4}-\d{2}$/", $monthParam)) {
        sendResponse(400, [
            "success" => false,
            "message" => "Tháng lọc phải có định dạng YYYY-MM",
        ]);
    }
    $whereClauses[] = "DATE_FORMAT(i.billing_month, '%Y-%m') = :billing_ym";
    $params[":billing_ym"] = $monthParam;
}

if ($roomIdParam !== "") {
    $roomId = filter_var($roomIdParam, FILTER_VALIDATE_INT, [
        "options" => ["min_range" => 1],
    ]);
    if ($roomId === false) {
        sendResponse(400, [
            "success" => false,
            "message" => "ID phòng không hợp lệ",
        ]);
    }
    $whereClauses[] = "r.room_id = :room_id";
    $params[":room_id"] = $roomId;
}

if ($searchParam !== "") {
    $whereClauses[] = "(r.room_number LIKE :s_room OR u.full_name LIKE :s_name OR u.username LIKE :s_user)";
    $likeValue = "%" . $searchParam . "%";
    $params[":s_room"] = $likeValue;
    $params[":s_name"] = $likeValue;
    $params[":s_user"] = $likeValue;
}

$whereSql = $whereClauses ? "WHERE " . implode(" AND ", $whereClauses) : "";

try {
    $sql = "SELECT
                i.invoice_id,
                i.contract_id,
                i.billing_month,
                i.total_amount,
                i.status,
                i.due_date,
                i.paid_at,
                i.created_at,
                r.room_id,
                r.room_number,
                r.floor,
                u.user_id,
                u.username,
                u.full_name,
                u.phone,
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
            {$whereSql}
            ORDER BY
                FIELD(i.status, 'unpaid', 'paid'),
                i.billing_month DESC,
                i.invoice_id DESC,
                FIELD(d.fee_type, 'room', 'electricity', 'water', 'cleaning', 'parking')";

    $stmt = $conn->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $invoices = [];
    foreach ($rows as $row) {
        $invoiceId = (int)$row["invoice_id"];
        if (!isset($invoices[$invoiceId])) {
            $invoices[$invoiceId] = [
                "invoice_id" => $invoiceId,
                "contract_id" => (int)$row["contract_id"],
                "billing_month" => $row["billing_month"],
                "total_amount" => (float)$row["total_amount"],
                "status" => $row["status"],
                "due_date" => $row["due_date"],
                "paid_at" => $row["paid_at"],
                "created_at" => $row["created_at"],
                "room_id" => (int)$row["room_id"],
                "room_number" => $row["room_number"],
                "floor" => (int)$row["floor"],
                "user_id" => (int)$row["user_id"],
                "username" => $row["username"],
                "full_name" => $row["full_name"],
                "phone" => $row["phone"],
                "details" => [],
            ];
        }

        if ($row["fee_type"] !== null) {
            $invoices[$invoiceId]["details"][] = [
                "fee_type" => $row["fee_type"],
                "amount" => (float)$row["amount"],
            ];
        }
    }

    $summarySql = "SELECT
                       COUNT(*) AS total,
                       SUM(CASE WHEN status = 'unpaid' THEN 1 ELSE 0 END) AS unpaid_count,
                       SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) AS paid_count,
                       COALESCE(SUM(CASE WHEN status = 'unpaid' THEN total_amount ELSE 0 END), 0) AS unpaid_amount,
                       COALESCE(SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END), 0) AS paid_amount
                   FROM invoices";
    $summary = $conn->query($summarySql)->fetch(PDO::FETCH_ASSOC);

    $contractsStmt = $conn->query(
        "SELECT
            c.contract_id,
            c.room_id,
            r.room_number,
            r.floor,
            r.price AS room_price,
            u.full_name,
            u.username
         FROM contracts AS c
         INNER JOIN tenants AS t ON c.tenant_id = t.tenant_id
         INNER JOIN users AS u ON t.user_id = u.user_id
         INNER JOIN rooms AS r ON c.room_id = r.room_id
         WHERE c.status = 'active'
         ORDER BY r.floor ASC, r.room_number ASC"
    );
    $activeContracts = $contractsStmt->fetchAll(PDO::FETCH_ASSOC);

    $roomsStmt = $conn->query(
        "SELECT room_id, room_number, floor FROM rooms ORDER BY floor ASC, room_number ASC"
    );
    $rooms = $roomsStmt->fetchAll(PDO::FETCH_ASSOC);

    sendResponse(200, [
        "success" => true,
        "data" => [
            "invoices" => array_values($invoices),
            "summary" => [
                "total" => (int)($summary["total"] ?? 0),
                "unpaid_count" => (int)($summary["unpaid_count"] ?? 0),
                "paid_count" => (int)($summary["paid_count"] ?? 0),
                "unpaid_amount" => (float)($summary["unpaid_amount"] ?? 0),
                "paid_amount" => (float)($summary["paid_amount"] ?? 0),
            ],
            "active_contracts" => $activeContracts,
            "rooms" => $rooms,
            "fee_config" => [
                "water" => 200000,
                "cleaning" => 50000,
                "parking" => 150000,
            ],
        ],
    ]);
} catch (PDOException $e) {
    error_log("Admin invoices list failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể lấy danh sách hóa đơn",
    ]);
}
