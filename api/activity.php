<?php
declare(strict_types=1);

require __DIR__ . '/lib/bootstrap.php';

try {
    require_admin();
    $json = read_json_body();
    $action = request_value('action', $json);
    if ($action === '') {
        $action = $_SERVER['REQUEST_METHOD'] === 'GET' ? 'list' : '';
    }

    if ($_SERVER['REQUEST_METHOD'] === 'GET' && ($action === '' || $action === 'list')) {
        json_ok(['logs' => list_activity_logs()]);
    }

    json_error('عملیات درخواستی نامعتبر است.', 400, 'invalid_action');
} catch (Throwable $e) {
    json_error('خواندن لاگ فعالیت انجام نشد.', 500, 'server');
}
