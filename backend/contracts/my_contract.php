
<?php

/* CONTRACT API */

require_once __DIR__ . "/../auth/session.php";
require_once __DIR__ . "/../config/database.php";
$rentalPolicy = require __DIR__ . "/../config/rental_policy.php";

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
        "message" => "Vui lòng đăng nhập tài khoản người thuê"
    ]);
}

/* GET CONTRACT */

try {
    $userId = (int)$_SESSION["user_id"];

    $sql = "SELECT
                c.contract_id,
                c.start_date,
                c.end_date,
                c.deposit,
                c.status AS contract_status,
                r.room_id,
                r.room_number,
                r.floor,
                r.area,
                r.price,
                r.status AS room_status,
                rt.type_name,
                u.full_name,
                u.username
            FROM contracts AS c
            INNER JOIN tenants AS t
                ON c.tenant_id = t.tenant_id
            INNER JOIN users AS u
                ON t.user_id = u.user_id
            INNER JOIN rooms AS r
                ON c.room_id = r.room_id
            LEFT JOIN room_types AS rt
                ON r.room_type_id = rt.type_id
            WHERE u.user_id = :user_id
                AND u.role = 'tenant'
                AND u.status = 'active'
            ORDER BY
                CASE c.status
                    WHEN 'active' THEN 0
                    WHEN 'pending' THEN 1
                    WHEN 'ended' THEN 2
                    ELSE 3
                END,
                c.start_date DESC,
                c.contract_id DESC
            LIMIT 1";

    $stmt = $conn->prepare($sql);

    $stmt->execute([
        ":user_id" => $userId
    ]);

    $contract = $stmt->fetch(PDO::FETCH_ASSOC);

    /* NO CONTRACT */

    if (!$contract) {
        sendResponse(200, [
            "success" => true,
            "message" => "Bạn chưa có hợp đồng thuê phòng",
            "data" => null
        ]);
    }

    /* FORMAT DATA */

    $result = [
        "contract_id" => (int)$contract["contract_id"],
        "start_date" => $contract["start_date"],
        "end_date" => $contract["end_date"],
        "deposit" => (float)$contract["deposit"],
        "contract_status" => $contract["contract_status"],
        "terms" => $rentalPolicy["terms"],

        "room_id" => (int)$contract["room_id"],
        "room_number" => $contract["room_number"],
        "floor" => (int)$contract["floor"],
        "area" => (float)$contract["area"],
        "price" => (float)$contract["price"],
        "room_status" => $contract["room_status"],
        "type_name" => $contract["type_name"],

        "full_name" => $contract["full_name"],
        "username" => $contract["username"]
    ];

    sendResponse(200, [
        "success" => true,
        "message" => "Lấy hợp đồng thành công",
        "data" => $result
    ]);

} catch (PDOException $e) {
    error_log($e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể tải thông tin hợp đồng"
    ]);
}

?>
