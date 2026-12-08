<?php
/**
 * Build the base project URL (scheme + host[:port] + /qlphongtro_thobao) from the current request.
 */
function getProjectBaseUrl(): string
{
    $isHttps =
        (!empty($_SERVER["HTTPS"]) && $_SERVER["HTTPS"] !== "off") ||
        (($_SERVER["SERVER_PORT"] ?? "") == 443);

    $scheme = $isHttps ? "https" : "http";
    $host = $_SERVER["HTTP_HOST"] ?? "localhost";

    $scriptName = str_replace("\\", "/", $_SERVER["SCRIPT_NAME"] ?? "");
    $backendPos = strpos($scriptName, "/backend/");

    if ($backendPos !== false) {
        $projectPath = substr($scriptName, 0, $backendPos);
    } else {
        $projectPath = rtrim(dirname($scriptName), "/");
    }

    return $scheme . "://" . $host . $projectPath;
}
