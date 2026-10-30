
<?php
header("Content-Type: application/json; charset=utf-8");
header("Access-Control-Allow-Origin: *");

require_once __DIR__ . "/../config/database.php";

try {
    $sql = "SELECT
                rooms.room_id,
                rooms.room_number,
                rooms.floor,
                rooms.area,
                rooms.price,
                rooms.status,
                rooms.description,
                rooms.image,
                room_types.type_name,
                room_types.max_people
            FROM rooms
            INNER JOIN room_types
                ON rooms.room_type_id = room_types.type_id
            ORDER BY rooms.floor, rooms.room_number";

    $stmt = $conn->query($sql);

    $rooms = $stmt->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode([
        "success" => true,
        "data" => $rooms
    ], JSON_UNESCAPED_UNICODE);

} catch (PDOException $e) {
    error_log($e->getMessage());

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "Không thể lấy danh sách phòng"
    ], JSON_UNESCAPED_UNICODE);
}
?>
