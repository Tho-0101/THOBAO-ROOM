
<?php
header("Content-Type: application/json; charset=utf-8");
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: GET, OPTIONS");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    http_response_code(405);

    echo json_encode([
        "success" => false,
        "message" => "Phương thức không hợp lệ"
    ], JSON_UNESCAPED_UNICODE);

    exit;
}

require_once __DIR__ . "/../config/database.php";

$id = filter_var(
    $_GET["id"] ?? null,
    FILTER_VALIDATE_INT,
    ["options" => ["min_range" => 1]]
);

if ($id === false || $id === null) {
    http_response_code(400);

    echo json_encode([
        "success" => false,
        "message" => "ID phòng không hợp lệ"
    ], JSON_UNESCAPED_UNICODE);

    exit;
}

try {
    $sql = "SELECT
                r.room_id,
                r.room_number,
                r.floor,
                r.area,
                r.price,
                r.status,
                r.description,
                r.image,
                rt.type_name,
                rt.max_people
            FROM rooms AS r
            INNER JOIN room_types AS rt
                ON r.room_type_id = rt.type_id
            WHERE r.room_id = :id
            LIMIT 1";

    $stmt = $conn->prepare($sql);
    $stmt->bindValue(":id", $id, PDO::PARAM_INT);
    $stmt->execute();

    $room = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$room) {
        http_response_code(404);

        echo json_encode([
            "success" => false,
            "message" => "Không tìm thấy phòng"
        ], JSON_UNESCAPED_UNICODE);

        exit;
    }

    $imageSql = "SELECT
                    image_id,
                    image_url,
                    caption
                FROM room_images
                WHERE room_id = :id
                ORDER BY sort_order ASC, image_id ASC";

    $imageStmt = $conn->prepare($imageSql);
    $imageStmt->bindValue(":id", $id, PDO::PARAM_INT);
    $imageStmt->execute();

    $room["images"] = $imageStmt->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode([
        "success" => true,
        "data" => $room
    ], JSON_UNESCAPED_UNICODE);

} catch (PDOException $e) {
    error_log($e->getMessage());

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "Không thể lấy chi tiết phòng. Hãy kiểm tra bảng room_images."
    ], JSON_UNESCAPED_UNICODE);
}
?>
