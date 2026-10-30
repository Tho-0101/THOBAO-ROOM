
<?php
header("Content-Type: application/json; charset=utf-8");
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

function sendResponse($statusCode, $data) {
    http_response_code($statusCode);

    echo json_encode(
        $data,
        JSON_UNESCAPED_UNICODE
    );

    exit;
}

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ"
    ]);
}

require_once __DIR__ . "/../config/database.php";

$data = json_decode(
    file_get_contents("php://input"),
    true
);

$lookupCode = trim(
    (string)($data["lookup_code"] ?? "")
);

if (!preg_match('/^[a-f0-9]{32}$/i', $lookupCode)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Mã tra cứu không hợp lệ"
    ]);
}

try {
    $lookupHash = hash(
        "sha256",
        strtolower($lookupCode)
    );

    $sql = "SELECT
                rr.request_id,
                r.room_number,
                rr.status,
                rr.expected_move_in_date,
                rr.created_at
            FROM rental_requests AS rr
            INNER JOIN rooms AS r
                ON rr.room_id = r.room_id
            WHERE rr.lookup_code_hash = :lookup_hash
            LIMIT 1";

    $stmt = $conn->prepare($sql);

    $stmt->execute([
        ":lookup_hash" => $lookupHash
    ]);

    $request = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$request) {
        sendResponse(404, [
            "success" => false,
            "message" => "Không tìm thấy yêu cầu thuê phòng"
        ]);
    }

    sendResponse(200, [
        "success" => true,
        "data" => $request
    ]);

} catch (PDOException $e) {
    error_log($e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể tra cứu yêu cầu"
    ]);
}
?>
