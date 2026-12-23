<?php
declare(strict_types=1);

require __DIR__ . '/lib/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('روش درخواست نامعتبر است.', 405, 'method');
}

try {
    $user = current_user();
    $stmt = db()->prepare('DELETE FROM ati_sessions WHERE id = ?');
    $stmt->bind_param('i', $user['session_id']);
    $stmt->execute();
    $stmt->close();
    write_activity_log(
        $user,
        'logout',
        'خروج از سامانه',
        'session',
        (int) $user['session_id']
    );
    json_ok(['message' => 'خروج انجام شد.']);
} catch (Throwable $e) {
    json_error('خروج انجام نشد.', 500, 'server');
}
