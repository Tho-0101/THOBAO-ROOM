<?php
require_once __DIR__ . "/require_admin.php";

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ",
    ]);
}

$currentAdmin = requireAdminAuth($conn);

sendResponse(200, [
    "success" => true,
    "data" => $currentAdmin,
]);
?>
