<?php
require_once __DIR__ . "/../auth/require_admin.php";

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ",
    ]);
}

requireAdminAuth($conn);

try {
    $roomStats = $conn->query(
        "SELECT
            COUNT(*) AS total,
            SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) AS available,
            SUM(CASE WHEN status = 'occupied' THEN 1 ELSE 0 END) AS occupied,
            SUM(CASE WHEN status = 'maintenance' THEN 1 ELSE 0 END) AS maintenance
         FROM rooms"
    )->fetch(PDO::FETCH_ASSOC);

    $tenantStats = $conn->query(
        "SELECT
            COUNT(*) AS total,
            SUM(CASE WHEN u.status = 'active' THEN 1 ELSE 0 END) AS active,
            SUM(CASE WHEN u.status = 'locked' THEN 1 ELSE 0 END) AS locked
         FROM tenants AS t
         INNER JOIN users AS u ON t.user_id = u.user_id
         WHERE u.role = 'tenant'"
    )->fetch(PDO::FETCH_ASSOC);

    $contractStats = $conn->query(
        "SELECT
            SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active,
            SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
            SUM(CASE WHEN status = 'ended' THEN 1 ELSE 0 END) AS ended
         FROM contracts"
    )->fetch(PDO::FETCH_ASSOC);

    $invoiceStats = $conn->query(
        "SELECT
            SUM(CASE WHEN status = 'unpaid' THEN 1 ELSE 0 END) AS unpaid_count,
            COALESCE(SUM(CASE WHEN status = 'unpaid' THEN total_amount ELSE 0 END), 0) AS unpaid_amount,
            SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) AS paid_count,
            COALESCE(SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END), 0) AS paid_amount
         FROM invoices"
    )->fetch(PDO::FETCH_ASSOC);

    $monthlyRevenue = $conn->query(
        "SELECT
            DATE_FORMAT(billing_month, '%Y-%m') AS billing_ym,
            DATE_FORMAT(billing_month, '%m/%Y') AS month_label,
            COUNT(*) AS paid_count,
            COALESCE(SUM(total_amount), 0) AS revenue
         FROM invoices
         WHERE status = 'paid'
         GROUP BY billing_ym, month_label
         ORDER BY billing_ym DESC
         LIMIT 12"
    )->fetchAll(PDO::FETCH_ASSOC);

    $repairStats = $conn->query(
        "SELECT
            SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
            SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END) AS processing,
            SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed
         FROM repair_requests"
    )->fetch(PDO::FETCH_ASSOC);

    $rentalRequestStats = $conn->query(
        "SELECT
            SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
            SUM(CASE WHEN status = 'contacted' THEN 1 ELSE 0 END) AS contacted
         FROM rental_requests"
    )->fetch(PDO::FETCH_ASSOC);

    $resetStats = $conn->query(
        "SELECT
            SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending
         FROM password_reset_requests"
    )->fetch(PDO::FETCH_ASSOC);

    $recentUnpaid = $conn->query(
        "SELECT
            i.invoice_id,
            i.billing_month,
            i.total_amount,
            i.due_date,
            r.room_number,
            u.full_name
         FROM invoices AS i
         INNER JOIN contracts AS c ON i.contract_id = c.contract_id
         INNER JOIN rooms AS r ON c.room_id = r.room_id
         INNER JOIN tenants AS t ON c.tenant_id = t.tenant_id
         INNER JOIN users AS u ON t.user_id = u.user_id
         WHERE i.status = 'unpaid'
         ORDER BY i.due_date ASC, i.invoice_id DESC
         LIMIT 5"
    )->fetchAll(PDO::FETCH_ASSOC);

    $recentRepairs = $conn->query(
        "SELECT
            rr.repair_id,
            rr.title,
            rr.status,
            rr.created_at,
            r.room_number
         FROM repair_requests AS rr
         INNER JOIN contracts AS c ON rr.contract_id = c.contract_id
         INNER JOIN rooms AS r ON c.room_id = r.room_id
         WHERE rr.status IN ('pending', 'processing')
         ORDER BY rr.created_at DESC, rr.repair_id DESC
         LIMIT 5"
    )->fetchAll(PDO::FETCH_ASSOC);

    sendResponse(200, [
        "success" => true,
        "data" => [
            "rooms" => [
                "total" => (int)($roomStats["total"] ?? 0),
                "available" => (int)($roomStats["available"] ?? 0),
                "occupied" => (int)($roomStats["occupied"] ?? 0),
                "maintenance" => (int)($roomStats["maintenance"] ?? 0),
            ],
            "tenants" => [
                "total" => (int)($tenantStats["total"] ?? 0),
                "active" => (int)($tenantStats["active"] ?? 0),
                "locked" => (int)($tenantStats["locked"] ?? 0),
            ],
            "contracts" => [
                "active" => (int)($contractStats["active"] ?? 0),
                "pending" => (int)($contractStats["pending"] ?? 0),
                "ended" => (int)($contractStats["ended"] ?? 0),
            ],
            "invoices" => [
                "unpaid_count" => (int)($invoiceStats["unpaid_count"] ?? 0),
                "unpaid_amount" => (float)($invoiceStats["unpaid_amount"] ?? 0),
                "paid_count" => (int)($invoiceStats["paid_count"] ?? 0),
                "paid_amount" => (float)($invoiceStats["paid_amount"] ?? 0),
            ],
            "monthly_revenue" => array_map(function ($row) {
                return [
                    "billing_ym" => $row["billing_ym"],
                    "month_label" => $row["month_label"],
                    "paid_count" => (int)$row["paid_count"],
                    "revenue" => (float)$row["revenue"],
                ];
            }, $monthlyRevenue),
            "repairs" => [
                "pending" => (int)($repairStats["pending"] ?? 0),
                "processing" => (int)($repairStats["processing"] ?? 0),
                "completed" => (int)($repairStats["completed"] ?? 0),
            ],
            "rental_requests" => [
                "pending" => (int)($rentalRequestStats["pending"] ?? 0),
                "contacted" => (int)($rentalRequestStats["contacted"] ?? 0),
            ],
            "password_resets" => [
                "pending" => (int)($resetStats["pending"] ?? 0),
            ],
            "recent_unpaid" => $recentUnpaid,
            "recent_repairs" => $recentRepairs,
        ],
    ]);
} catch (PDOException $e) {
    error_log("Admin dashboard stats failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể tải dữ liệu thống kê tổng quan",
    ]);
}
