
<?php
header("Content-Type: application/json; charset=utf-8");
header("Cache-Control: no-store");

$allowedOrigin = "http://localhost:5173";
$origin = $_SERVER["HTTP_ORIGIN"] ?? "";

if ($origin === $allowedOrigin) {
    header("Access-Control-Allow-Origin: " . $allowedOrigin);
    header("Access-Control-Allow-Credentials: true");
}

header("Vary: Origin");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, X-CSRF-Token");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}

ini_set("session.use_strict_mode", "1");

session_set_cookie_params([
    "lifetime" => 0,
    "path" => "/",
    "httponly" => true,
    "secure" => !empty($_SERVER["HTTPS"]) &&
        $_SERVER["HTTPS"] !== "off",
    "samesite" => "Lax"
]);

session_start();

function sendResponse($statusCode, $data) {
    http_response_code($statusCode);

    echo json_encode(
        $data,
        JSON_UNESCAPED_UNICODE
    );

    exit;
}
?>
