
<?php

/* PASSWORD RESET CSRF TOKEN */

require_once __DIR__ . "/../auth/session.php";

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    sendResponse(405, [
        "success" => false,
        "message" => "Phương thức không hợp lệ"
    ]);
}

if (empty($_SESSION["password_reset_csrf"])) {
    $_SESSION["password_reset_csrf"] =
        bin2hex(random_bytes(32));
}

header("Cache-Control: no-store");

sendResponse(200, [
    "success" => true,
    "csrf_token" => $_SESSION["password_reset_csrf"]
]);
