<?php
declare(strict_types=1);

require __DIR__ . '/lib/bootstrap.php';
require __DIR__ . '/lib/phonebook.php';
require __DIR__ . '/lib/melipayamak.php';

function public_sms_log(array $row): array
{
    $first = trim((string) ($row['first_name'] ?? ''));
    $last = trim((string) ($row['last_name'] ?? ''));
    $sender = trim($first . ' ' . $last);
    if ($sender === '') {
        $sender = (string) ($row['username'] ?? '');
    }

    return [
        'id' => (int) $row['id'],
        'recipient_name' => (string) $row['recipient_name'],
        'recipient_phone' => (string) $row['recipient_phone'],
        'group_id' => $row['group_id'] !== null ? (int) $row['group_id'] : null,
        'group_name' => (string) $row['group_name'],
        'message' => (string) $row['message'],
        'status' => (string) $row['status'],
        'provider_id' => (string) $row['provider_id'],
        'error_message' => (string) $row['error_message'],
        'sender_name' => $sender,
        'created_at' => (string) $row['created_at'],
    ];
}

try {
    $user = current_user();
    $json = read_json_body();
    $action = request_value('action', $json);

    if ($_SERVER['REQUEST_METHOD'] === 'GET' && ($action === '' || $action === 'list')) {
        $result = db()->query(
            'SELECT l.id, l.recipient_name, l.recipient_phone, l.group_id, l.group_name, l.message,
                    l.status, l.provider_id, l.error_message, l.created_at,
                    u.username, u.first_name, u.last_name
             FROM ati_sms_logs l
             INNER JOIN ati_users u ON u.id = l.user_id
             ORDER BY l.created_at DESC, l.id DESC'
        );
        $rows = [];
        while ($row = $result->fetch_assoc()) {
            $rows[] = public_sms_log($row);
        }
        write_activity_log(
            $user,
            'reports_view',
            'مشاهده گزارش پیامک‌های ارسالی',
            'report',
            null
        );
        json_ok(['logs' => $rows]);
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST' || $action !== 'send_single') {
        json_error('عملیات درخواستی نامعتبر است.', 400, 'invalid_action');
    }

    $recipientName = request_value('recipient_name', $json);
    $groupId = request_int_value('group_id', $json);
    $message = request_value('message', $json);
    $phoneRaw = request_value('recipient_phone', $json);

    if ($recipientName === '') {
        json_error('نام گیرنده را وارد کنید.', 422, 'validation');
    }
    if (mb_strlen($recipientName) > 120) {
        json_error('نام گیرنده طولانی است.', 422, 'validation');
    }
    $group = $groupId > 0 ? fetch_group_row($groupId) : null;
    if (!$group) {
        json_error('گروه گیرندگان را انتخاب کنید.', 422, 'validation');
    }
    $phone = normalize_mobile($phoneRaw);
    if ($phone === false) {
        json_error('شماره گیرنده معتبر نیست. شماره باید ۱۱ رقم و با ۰۹ شروع شود.', 422, 'validation');
    }
    if ($message === '') {
        json_error('متن پیام را وارد کنید.', 422, 'validation');
    }
    if (mb_strlen($message) > 900) {
        json_error('متن پیام طولانی است.', 422, 'validation');
    }

    $sms = load_sms_settings();
    if (
        trim((string) $sms['txt_sms_user_name_maktabsoft']) === ''
        || (string) $sms['txt_sms_password_maktabsoft'] === ''
        || trim((string) $sms['txt_sms_source_maktabsoft']) === ''
    ) {
        json_error('ابتدا اطلاعات پنل ملی‌پیامک را در تنظیمات وارد کنید.', 422, 'sms_config');
    }

    $result = send_sms_mellipayamak($phone, $message);
    $groupName = (string) $group['name'];
    $userId = (int) $user['id'];

    if (!$result['ok']) {
        insert_sms_log(
            $userId,
            $groupId,
            $recipientName,
            $phone,
            $groupName,
            $message,
            'failed',
            (string) ($result['provider_id'] ?? ''),
            mb_substr((string) ($result['error'] ?? 'ارسال ناموفق'), 0, 255, 'UTF-8')
        );
        json_error((string) $result['error'], 422, 'send_failed');
    }

    insert_sms_log(
        $userId,
        $groupId,
        $recipientName,
        $phone,
        $groupName,
        $message,
        'sent',
        (string) $result['provider_id'],
        ''
    );

    json_ok([
        'message' => 'پیامک با موفقیت ارسال شد.',
        'provider_id' => (string) $result['provider_id'],
        'recipient_name' => $recipientName,
        'recipient_phone' => $phone,
        'group_id' => $groupId,
        'group_name' => $groupName,
        'contact_exists' => contact_name_exists_in_group($groupId, $recipientName),
    ]);
} catch (Throwable $e) {
    json_error('انجام عملیات پیامک ممکن نشد.', 500, 'server');
}
