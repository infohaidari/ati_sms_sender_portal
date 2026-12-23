<?php
declare(strict_types=1);

function melipayamak_error_message(mixed $value): string
{
    $code = is_numeric($value) ? (string) (int) $value : trim((string) $value);
    $map = [
        '0' => 'نام کاربری یا رمز عبور پنل ملی‌پیامک نادرست است.',
        '1' => 'درخواست ارسال پیامک کامل نشد.',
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
        '-108' => 'آی‌پی سرور به‌دلیل تلاش ناموفق استفاده از API مسدود شده است.',
        '-109' => 'تنظیم آی‌پی مجاز برای استفاده از API الزامی است.',
        '-110' => 'استفاده از ApiKey به‌جای رمز عبور الزامی است.',
    ];

    return $map[$code] ?? ('ارسال پیامک ناموفق بود. کد پنل: ' . ($code !== '' ? $code : 'نامشخص'));
}

function melipayamak_retstatus_message(mixed $retStatus, mixed $value): string
{
    $status = is_numeric($retStatus) ? (string) (int) $retStatus : trim((string) $retStatus);
    $map = [
        '0' => 'نام کاربری یا رمز عبور پنل ملی‌پیامک نادرست است.',
        '9' => 'ملی‌پیامک با خطای داخلی روبه‌رو شد.',
        '25' => 'عملیات ارسال در ملی‌پیامک انجام نشد.',
        '35' => 'شماره گیرنده در لیست سیاه مخابرات است.',
        '36' => 'حساب پنل ملی‌پیامک مجوز این عملیات را ندارد.',
        '41' => 'ارسال پیامک در وضعیت فعلی پنل ممکن نیست.',
    ];

    if (isset($map[$status])) {
        return $map[$status];
    }

    return melipayamak_error_message($value);
}

function melipayamak_is_rec_id(mixed $value): bool
{
    $raw = trim((string) $value);
    return $raw !== '' && preg_match('/^\d{16,}$/', $raw) === 1;
}

function melipayamak_request(string $path, array $data): array
{
    if (!function_exists('curl_init')) {
        return [
            'ok' => false,
            'http' => 0,
            'body' => '',
            'error' => 'افزونه cURL در PHP فعال نیست.',
        ];
    }

    $handle = curl_init();
    curl_setopt($handle, CURLOPT_URL, 'https://rest.payamak-panel.com/api/SendSMS/' . $path);
    curl_setopt($handle, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($handle, CURLOPT_SSL_VERIFYHOST, false);
    curl_setopt($handle, CURLOPT_SSL_VERIFYPEER, false);
    curl_setopt($handle, CURLOPT_POST, true);
    curl_setopt($handle, CURLOPT_POSTFIELDS, http_build_query($data));
    curl_setopt($handle, CURLOPT_CONNECTTIMEOUT, 15);
    curl_setopt($handle, CURLOPT_TIMEOUT, 30);

    $response = curl_exec($handle);
    $curlErrno = curl_errno($handle);
    $http = (int) curl_getinfo($handle, CURLINFO_HTTP_CODE);
    curl_close($handle);

    if ($curlErrno || $response === false) {
        return [
            'ok' => false,
            'http' => $http,
            'body' => '',
            'error' => 'ارتباط با پنل ملی‌پیامک برقرار نشد.',
        ];
    }

    return [
        'ok' => true,
        'http' => $http,
        'body' => (string) $response,
        'error' => '',
    ];
}

function melipayamak_user_numbers(?string $username = null, ?string $password = null): array
{
    $sms = load_sms_settings();
    $username = trim((string) ($username ?? $sms['txt_sms_user_name_maktabsoft']));
    $password = (string) ($password ?? $sms['txt_sms_password_maktabsoft']);
    if ($username === '' || $password === '') {
        return [];
    }

    $result = melipayamak_request('GetUserNumbers', [
        'UserName' => $username,
        'PassWord' => $password,
    ]);
    if (!$result['ok']) {
        return [];
    }

    $json = json_decode($result['body']);
    $rows = [];
    if (is_object($json) && isset($json->Data) && is_array($json->Data)) {
        $rows = $json->Data;
    } elseif (is_array($json)) {
        $rows = $json;
    }

    $numbers = [];
    foreach ($rows as $row) {
        $number = '';
        if (is_object($row)) {
            $number = trim((string) ($row->Number ?? $row->number ?? ''));
        } elseif (is_array($row)) {
            $number = trim((string) ($row['Number'] ?? $row['number'] ?? ''));
        } elseif (is_string($row) || is_numeric($row)) {
            $number = trim((string) $row);
        }
        if ($number !== '') {
            $numbers[] = $number;
        }
    }

    return array_values(array_unique($numbers));
}

function normalize_sms_source(string $source, ?string $username = null, ?string $password = null): string
{
    $source = trim($source);
    if ($source === '') {
        return '';
    }

    $numbers = melipayamak_user_numbers($username, $password);
    if ($numbers === []) {
        return $source;
    }
    if (in_array($source, $numbers, true)) {
        return $source;
    }
    if (str_starts_with($source, '0')) {
        $withoutZero = substr($source, 1);
        if (in_array($withoutZero, $numbers, true)) {
            return $withoutZero;
        }
    }

    return $source;
}

function persist_sms_source_if_changed(string $source): void
{
    $current = trim((string) load_sms_settings()['txt_sms_source_maktabsoft']);
    if ($source === '' || $source === $current) {
        return;
    }
    save_config_group('config_sms', [
        'txt_sms_source_maktabsoft' => $source,
    ]);
}

function parse_melipayamak_send_response(string $response): array
{
    $json = json_decode($response);
    if (!is_object($json)) {
        return [
            'ok' => false,
            'provider_id' => '',
            'error' => 'پاسخ پنل ملی‌پیامک قابل خواندن نیست.',
        ];
    }

    $value = $json->Value ?? null;
    $retStatus = $json->RetStatus ?? null;
    $providerId = $value === null ? '' : trim((string) $value);

    if (melipayamak_is_rec_id($value) && ($retStatus === null || (int) $retStatus === 1)) {
        return [
            'ok' => true,
            'provider_id' => $providerId,
            'error' => '',
        ];
    }

    $error = $retStatus !== null && (int) $retStatus !== 1
        ? melipayamak_retstatus_message($retStatus, $value)
        : melipayamak_error_message($value);

    return [
        'ok' => false,
        'provider_id' => $providerId,
        'error' => $error,
    ];
}

function send_sms_mellipayamak(string $mobile, string $text): array
{
    $sms = load_sms_settings();
    $username = trim((string) $sms['txt_sms_user_name_maktabsoft']);
    $password = (string) $sms['txt_sms_password_maktabsoft'];
    $from = normalize_sms_source(trim((string) $sms['txt_sms_source_maktabsoft']), $username, $password);

    if ($username === '' || $password === '' || $from === '') {
        return [
            'ok' => false,
            'provider_id' => '',
            'error' => 'اطلاعات پنل ملی‌پیامک در تنظیمات کامل نیست.',
        ];
    }

    persist_sms_source_if_changed($from);

    $result = melipayamak_request('SendSMS', [
        'UserName' => $username,
        'PassWord' => $password,
        'To' => $mobile,
        'From' => $from,
        'Text' => $text . "\r\n" . 'لغو11',
        'IsFlash' => false,
    ]);

    if (!$result['ok']) {
        return [
            'ok' => false,
            'provider_id' => '',
            'error' => $result['error'] !== '' ? $result['error'] : 'ارتباط با پنل ملی‌پیامک برقرار نشد.',
        ];
    }

    return parse_melipayamak_send_response($result['body']);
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
            'INSERT INTO ati_sms_logs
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
            'INSERT INTO ati_sms_logs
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
