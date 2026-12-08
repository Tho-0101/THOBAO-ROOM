<?php
require_once __DIR__ . "/../auth/require_admin.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ",
    ]);
}

$currentAdmin = requireAdminAuth($conn);

$data = json_decode(file_get_contents("php://input"), true);

if (!is_array($data)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Dữ liệu không hợp lệ",
    ]);
}

$requestId = filter_var($data["request_id"] ?? null, FILTER_VALIDATE_INT, [
    "options" => ["min_range" => 1],
]);
$status = trim((string)($data["status"] ?? ""));
$contactResult = trim((string)($data["contact_result"] ?? ""));

$allowedStatuses = ["pending", "contacted", "approved", "rejected"];

if ($requestId === false || $requestId === null) {
    sendResponse(400, [
        "success" => false,
        "message" => "ID yêu cầu không hợp lệ",
    ]);
}

if (!in_array($status, $allowedStatuses, true)) {
    sendResponse(400, [
        "success" => false,
        "message" => "Trạng thái cập nhật không hợp lệ",
    ]);
}

if (strlen($contactResult) > 1000) {
    sendResponse(400, [
        "success" => false,
        "message" => "Kết quả liên hệ tối đa 1000 ký tự",
    ]);
}

try {
    $checkStmt = $conn->prepare(
        "SELECT rr.request_id, rr.note, rr.status, r.room_number, r.status AS room_status
         FROM rental_requests AS rr
         INNER JOIN rooms AS r ON rr.room_id = r.room_id
         WHERE rr.request_id = :request_id
         LIMIT 1"
    );
    $checkStmt->execute([":request_id" => $requestId]);
    $existing = $checkStmt->fetch(PDO::FETCH_ASSOC);

    if (!$existing) {
        sendResponse(404, [
            "success" => false,
            "message" => "Không tìm thấy yêu cầu thuê phòng",
        ]);
    }

    $updatedNote = $existing["note"];

    if ($contactResult !== "") {
        $baseNote = preg_replace(
            "/\n?\[Admin liên hệ[^\]]*\]:.*$/s",
            "",
            (string)($existing["note"] ?? "")
        );
        $baseNote = trim((string)$baseNote);

        $timestamp = date("d/m/Y H:i");
        $adminTag = "[Admin liên hệ - {$currentAdmin["full_name"]} - {$timestamp}]: {$contactResult}";

        $updatedNote = $baseNote !== "" ? $baseNote . "\n" . $adminTag : $adminTag;
    }

    $updStmt = $conn->prepare(
        "UPDATE rental_requests
         SET status = :status,
             note = :note
         WHERE request_id = :request_id"
    );
    $updStmt->execute([
        ":status" => $status,
        ":note" => $updatedNote === "" ? null : $updatedNote,
        ":request_id" => $requestId,
    ]);

    sendResponse(200, [
        "success" => true,
        "message" => "Cập nhật yêu cầu thuê phòng thành công",
        "data" => [
            "request_id" => (int)$requestId,
            "status" => $status,
            "note" => $updatedNote,
        ],
    ]);
} catch (PDOException $e) {
    error_log("Admin rental_requests update_status failed: " . $e->getMessage());

    sendResponse(500, [
        "success" => false,
        "message" => "Không thể cập nhật yêu cầu thuê phòng",
    ]);
}
