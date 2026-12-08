<?php
/**
 * Validate and store an uploaded JPG, PNG, or WEBP image file.
 *
 * @param array $file Entry from $_FILES.
 * @param string $targetDir Absolute directory path to store the file.
 * @param string $prefix Filename prefix.
 * @param int $maxBytes Maximum allowed file size in bytes.
 * @return array{ok: bool, filename?: string, message?: string}
 */
function saveUploadedImage(
    array $file,
    string $targetDir,
    string $prefix,
    int $maxBytes = 5242880
): array {
    if (($file["error"] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        return ["ok" => false, "message" => "Tải ảnh lên thất bại"];
    }

    if (($file["size"] ?? 0) <= 0 || ($file["size"] ?? 0) > $maxBytes) {
        return ["ok" => false, "message" => "Kích thước ảnh phải từ 1 byte đến 5MB"];
    }

    $tmpName = (string)($file["tmp_name"] ?? "");
    if ($tmpName === "" || !is_uploaded_file($tmpName)) {
        return ["ok" => false, "message" => "File tải lên không hợp lệ"];
    }

    $mimeType = null;
    if (class_exists("finfo")) {
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mimeType = $finfo->file($tmpName) ?: null;
    }

    if ($mimeType === null) {
        $imageInfo = @getimagesize($tmpName);
        if (is_array($imageInfo) && !empty($imageInfo["mime"])) {
            $mimeType = $imageInfo["mime"];
        }
    }

    $allowedMimeTypes = [
        "image/jpeg" => "jpg",
        "image/png" => "png",
        "image/webp" => "webp",
    ];

    if (!$mimeType || !isset($allowedMimeTypes[$mimeType])) {
        return ["ok" => false, "message" => "Chỉ hỗ trợ ảnh JPG, PNG hoặc WEBP"];
    }

    if (!is_dir($targetDir) && !mkdir($targetDir, 0777, true)) {
        return ["ok" => false, "message" => "Không thể tạo thư mục lưu ảnh"];
    }

    $extension = $allowedMimeTypes[$mimeType];
    $fileName = $prefix . "_" . date("Ymd_His") . "_" . bin2hex(random_bytes(5)) . "." . $extension;
    $targetPath = rtrim($targetDir, "/\\") . DIRECTORY_SEPARATOR . $fileName;

    if (!move_uploaded_file($tmpName, $targetPath)) {
        return ["ok" => false, "message" => "Không thể lưu ảnh tải lên"];
    }

    return ["ok" => true, "filename" => $fileName];
}
