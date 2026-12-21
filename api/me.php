<?php
declare(strict_types=1);

require __DIR__ . '/lib/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    json_error('روش درخواست نامعتبر است.', 405, 'method');
}

try {
    $user = current_user();
    json_ok([
        'user' => [
            'id' => $user['id'],
            'username' => $user['username'],
            'full_name' => $user['full_name'],
        ],
        'branding' => branding_payload(load_settings()),
    ]);
} catch (Throwable $e) {
    json_error('دریافت اطلاعات کاربر انجام نشد.', 500, 'server');
}
