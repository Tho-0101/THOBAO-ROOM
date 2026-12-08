<?php
/**
 * Insert a notification record for a tenant user.
 */
function createTenantNotification(
    PDO $conn,
    int $userId,
    string $title,
    string $content,
    ?string $targetPath = null
): void {
    $stmt = $conn->prepare(
        "INSERT INTO notifications (user_id, title, content, target_path, is_read)
         VALUES (:user_id, :title, :content, :target_path, 0)"
    );
    $stmt->execute([
        ":user_id" => $userId,
        ":title" => $title,
        ":content" => $content,
        ":target_path" => $targetPath,
    ]);
}
