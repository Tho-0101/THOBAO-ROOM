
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

if (!is_array($data)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Dữ liệu gửi lên không hợp lệ"
    ]);
}

$roomId = filter_var(
    $data["room_id"] ?? null,
    FILTER_VALIDATE_INT,
    ["options" => ["min_range" => 1]]
);

$fullName = trim((string)($data["full_name"] ?? ""));

$phone = preg_replace(
    '/[\s.\-()]/',
    '',
    (string)($data["phone"] ?? "")
);

$email = trim((string)($data["email"] ?? ""));
$moveInDate = trim((string)($data["expected_move_in_date"] ?? ""));
$note = trim((string)($data["note"] ?? ""));

if ($roomId === false || $roomId === null) {
    sendResponse(400, [
        "success" => false,
        "message" => "Phòng không hợp lệ"
    ]);
}

if (mb_strlen($fullName) < 2 || mb_strlen($fullName) > 100) {
    sendResponse(400, [
        "success" => false,
        "message" => "Họ tên phải có từ 2 đến 100 ký tự"
    ]);
}

if (!preg_match('/^(0[0-9]{9}|\+84[0-9]{9})$/', $phone)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Số điện thoại không hợp lệ"
    ]);
}

if ($email !== "" && (
    strlen($email) > 100 ||
    !filter_var($email, FILTER_VALIDATE_EMAIL)
)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Email không hợp lệ"
    ]);
}

$date = DateTimeImmutable::createFromFormat(
    "!Y-m-d",
    $moveInDate
);

$today = (new DateTimeImmutable(
    "today",
    new DateTimeZone("Asia/Ho_Chi_Minh")
))->format("Y-m-d");

if (
    !$date ||
    $date->format("Y-m-d") !== $moveInDate ||
    $moveInDate < $today
) {
    sendResponse(400, [
        "success" => false,
        "message" => "Ngày dự kiến thuê không hợp lệ"
    ]);
}

if (mb_strlen($note) > 1000) {
    sendResponse(400, [
        "success" => false,
        "message" => "Ghi chú không được quá 1000 ký tự"
    ]);
}

try {
    
$lookupCode = bin2hex(random_bytes(16));
$lookupHash = hash("sha256", $lookupCode);

   
$sql = "INSERT INTO rental_requests (
            room_id,
            lookup_code_hash,
            full_name,
            phone,
            email,
            expected_move_in_date,
            note
        )
        SELECT
            room_id,
            :lookup_hash,
            :full_name,
            :phone,
            :email,
            :move_in_date,
            :note
        FROM rooms
        WHERE room_id = :room_id
            AND status = 'available'";

$stmt = $conn->prepare($sql);

$stmt->execute([
    ":room_id" => $roomId,
    ":lookup_hash" => $lookupHash,
    ":full_name" => $fullName,
    ":phone" => $phone,
    ":email" => $email !== "" ? $email : null,
    ":move_in_date" => $moveInDate,
    ":note" => $note !== "" ? $note : null
]);

if ($stmt->rowCount() === 0) {
    sendResponse(409, [
        "success" => false,
        "message" => "Phòng không tồn tại hoặc không còn trống"
    ]);
}

sendResponse(201, [
    "success" => true,
    "message" => "Gửi yêu cầu thuê phòng thành công",
    "data" => [
        "request_id" => (int)$conn->lastInsertId(),
        "status" => "pending",
        "lookup_code" => $lookupCode
    ]
]);


} catch (PDOException $e) {
    error_log($e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể gửi yêu cầu thuê phòng"
    ]);
}
?>
