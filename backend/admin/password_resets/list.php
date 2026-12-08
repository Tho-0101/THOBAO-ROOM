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
$searchParam = trim((string)($_GET["search"] ?? ""));

$whereClauses = [];
$params = [];

if ($statusParam !== "") {
    if (!in_array($statusParam, ["pending", "completed", "rejected"], true)) {
        sendResponse(400, [
            "success" => false,
            "message" => "Trạng thái yêu cầu không hợp lệ",
        ]);
    }
    $whereClauses[] = "prr.status = :status";
    $params[":status"] = $statusParam;
}

if ($searchParam !== "") {
    $whereClauses[] = "(u.username LIKE :s_user OR u.full_name LIKE :s_name OR u.phone LIKE :s_phone OR u.email LIKE :s_email)";
    $likeValue = "%" . $searchParam . "%";
    $params[":s_user"] = $likeValue;
    $params[":s_name"] = $likeValue;
    $params[":s_phone"] = $likeValue;
    $params[":s_email"] = $likeValue;
}

$whereSql = $whereClauses ? "WHERE " . implode(" AND ", $whereClauses) : "";

try {
    $sql = "SELECT
                prr.reset_id,
                prr.user_id,
                prr.status,
                prr.created_at,
                prr.processed_at,
                prr.processed_by,
                u.username,
                u.full_name,
                u.email,
                u.phone,
                u.status AS account_status,
                admin_u.full_name AS processed_by_name,
                (
                    SELECT r.room_number
                    FROM tenants AS t2
                    INNER JOIN contracts AS c2 ON t2.tenant_id = c2.tenant_id
                    INNER JOIN rooms AS r ON c2.room_id = r.room_id
                    WHERE t2.user_id = u.user_id
                        AND c2.status = 'active'
                    ORDER BY c2.contract_id DESC
                    LIMIT 1
                ) AS room_number
            FROM password_reset_requests AS prr
            INNER JOIN users AS u
                ON prr.user_id = u.user_id
            LEFT JOIN users AS admin_u
                ON prr.processed_by = admin_u.user_id
            {$whereSql}
            ORDER BY
                FIELD(prr.status, 'pending', 'completed', 'rejected'),
                prr.created_at DESC,
                prr.reset_id DESC";

    $stmt = $conn->prepare($sql);
    $stmt->execute($params);
    $requests = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $summarySql = "SELECT
                       COUNT(*) AS total,
                       SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
                       SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed,
                       SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
                   FROM password_reset_requests";
    $summary = $conn->query($summarySql)->fetch(PDO::FETCH_ASSOC);

    sendResponse(200, [
        "success" => true,
        "data" => [
            "requests" => $requests,
            "summary" => [
                "total" => (int)($summary["total"] ?? 0),
                "pending" => (int)($summary["pending"] ?? 0),
                "completed" => (int)($summary["completed"] ?? 0),
                "rejected" => (int)($summary["rejected"] ?? 0),
            ],
        ],
    ]);
} catch (PDOException $e) {
    error_log("Admin password_resets list failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể lấy danh sách yêu cầu quên mật khẩu",
    ]);
}
