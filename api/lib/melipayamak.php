<?php
declare(strict_types=1);

function melipayamak_error_message(mixed $value): string
{
    $code = is_numeric($value) ? (string) (int) $value : trim((string) $value);
    $map = [
        '0' => 'نام کاربری یا رمز عبور پنل ملی‌پیامک نادرست است.',
        '1' => 'ارسال پیامک با موفقیت انجام شد.',
        '2' => 'اعتبار پنل ملی‌پیامک کافی نیست.',
        '3' => 'محدودیت ارسال روزانه پنل ملی‌پیامک پر شده است.',
        '4' => 'محدودیت حجم ارسال پنل ملی‌پیامک پر شده است.',
        '5' => 'شماره مبدا پنل ملی‌پیامک معتبر نیست.',
        '6' => 'سامانه ملی‌پیامک در حال به‌روزرسانی است.',
        '7' => 'متن پیامک شامل کلمه فیلترشده است.',
        '9' => 'ارسال از خطوط عمومی از طریق وب‌سرویس مجاز نیست.',
        '10' => 'کاربر پنل ملی‌پیامک فعال نیست.',
        '11' => 'پیامک ارسال نشد.',
        '12' => 'مدارک پنل ملی‌پیامک کامل نیست.',
        '14' => 'متن پیامک حاوی لینک است.',
        '15' => 'عبارت لغو11 در انتهای پیامک نیست.',
        '16' => 'شماره گیرنده یافت نشد.',
        '17' => 'متن پیامک خالی است.',
        '18' => 'شماره گیرنده معتبر نیست.',
        '35' => 'شماره گیرنده در لیست سیاه مخابرات است.',
    ];

    return $map[$code] ?? ('ارسال پیامک ناموفق بود. کد پنل: ' . ($code !== '' ? $code : 'نامشخص'));
}

function send_sms_mellipayamak(string $mobile, string $text): array
{
    $sms = load_sms_settings();
    $username = trim((string) $sms['txt_sms_user_name_maktabsoft']);
    $password = (string) $sms['txt_sms_password_maktabsoft'];
    $from = trim((string) $sms['txt_sms_source_maktabsoft']);

    if ($username === '' || $password === '' || $from === '') {
        return [
            'ok' => false,
            'provider_id' => '',
            'error' => 'اطلاعات پنل ملی‌پیامک در تنظیمات کامل نیست.',
        ];
    }

    if (!function_exists('curl_init')) {
        return [
            'ok' => false,
            'provider_id' => '',
            'error' => 'افزونه cURL در PHP فعال نیست.',
        ];
    }

    $payload = http_build_query([
        'UserName' => $username,
        'PassWord' => $password,
        'To' => $mobile,
        'From' => $from,
        'Text' => $text . "\r\n" . 'لغو11',
        'IsFlash' => 'false',
    ]);

    $handle = curl_init();
    curl_setopt($handle, CURLOPT_URL, 'https://rest.payamak-panel.com/api/SendSMS/SendSMS');
    curl_setopt($handle, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($handle, CURLOPT_SSL_VERIFYHOST, false);
    curl_setopt($handle, CURLOPT_SSL_VERIFYPEER, false);
    curl_setopt($handle, CURLOPT_POST, true);
    curl_setopt($handle, CURLOPT_POSTFIELDS, $payload);
    curl_setopt($handle, CURLOPT_CONNECTTIMEOUT, 15);
    curl_setopt($handle, CURLOPT_TIMEOUT, 30);

    $response = curl_exec($handle);
    $curlErrno = curl_errno($handle);
    curl_close($handle);

    if ($curlErrno) {
        return [
            'ok' => false,
            'provider_id' => '',
            'error' => 'ارتباط با پنل ملی‌پیامک برقرار نشد.',
        ];
    }

    $json = json_decode((string) $response);
    $value = is_object($json) ? ($json->Value ?? null) : null;
    if ($value === null || $value === '' || (is_numeric($value) && (float) $value <= 0)) {
        return [
            'ok' => false,
            'provider_id' => $value === null ? '' : (string) $value,
            'error' => melipayamak_error_message($value),
        ];
    }

    return [
        'ok' => true,
        'provider_id' => (string) $value,
        'error' => '',
    ];
}

function insert_sms_log(
    int $userId,
    ?int $groupId,
    string $recipientName,
    string $recipientPhone,
    string $groupName,
    string $message,
    string $status,
    string $providerId,
    string $errorMessage
): void {
    if ($groupId === null) {
        $stmt = db()->prepare(
            'INSERT INTO sms_logs
                (user_id, group_id, recipient_name, recipient_phone, group_name, message, status, provider_id, error_message)
             VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->bind_param(
            'isssssss',
            $userId,
            $recipientName,
            $recipientPhone,
            $groupName,
            $message,
            $status,
            $providerId,
            $errorMessage
        );
    } else {
        $stmt = db()->prepare(
            'INSERT INTO sms_logs
                (user_id, group_id, recipient_name, recipient_phone, group_name, message, status, provider_id, error_message)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->bind_param(
            'iisssssss',
            $userId,
            $groupId,
            $recipientName,
            $recipientPhone,
            $groupName,
            $message,
            $status,
            $providerId,
            $errorMessage
        );
    }
    $stmt->execute();
    $stmt->close();
}
