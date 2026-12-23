<?php
declare(strict_types=1);

function activity_action_label(string $action): string
{
    return match ($action) {
        'login' => 'ورود',
        'login_failed' => 'ورود ناموفق',
        'logout' => 'خروج',
        'session_expire' => 'انقضای نشست',
        'contact_insert' => 'ثبت مخاطب',
        'contact_edit' => 'ویرایش مخاطب',
        'contact_delete' => 'حذف مخاطب',
        'group_insert' => 'ثبت گروه',
        'group_rename' => 'تغییر نام گروه',
        'group_delete' => 'حذف گروه',
        'user_insert' => 'ثبت کاربر',
        'user_edit' => 'ویرایش کاربر',
        'user_delete' => 'حذف کاربر',
        'reports_view' => 'مشاهده گزارش پیامک',
        default => $action,
    };
}

function activity_actor_name(array $actor): string
{
    $fullName = trim((string) ($actor['full_name'] ?? ''));
    if ($fullName !== '') {
        return $fullName;
    }
    $composed = compose_full_name(
        (string) ($actor['first_name'] ?? ''),
        (string) ($actor['last_name'] ?? '')
    );
    if ($composed !== '') {
        return $composed;
    }
    return (string) ($actor['username'] ?? '');
}

function activity_clip(string $value, int $max): string
{
    $value = trim($value);
    $value = preg_replace('/[\x00-\x1F\x7F]/', '', $value) ?? '';
    if ($value === '') {
        return '';
    }
    if (function_exists('mb_substr')) {
        return mb_substr($value, 0, $max);
    }
    return substr($value, 0, $max);
}

function request_server_header(string $name, int $max = 255): string
{
    $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
    return activity_clip((string) ($_SERVER[$key] ?? ''), $max);
}

function parse_user_agent_parts(string $userAgent): array
{
    $ua = $userAgent;
    $browserName = '';
    $browserVersion = '';
    $osName = '';
    $osVersion = '';
    $deviceType = 'desktop';

    if ($ua === '') {
        return [
            'browser' => ['name' => '', 'version' => ''],
            'os' => ['name' => '', 'version' => ''],
            'device' => ['type' => ''],
        ];
    }

    if (preg_match('/Edg(?:e|A|iOS)?\/([0-9.]+)/i', $ua, $m)) {
        $browserName = 'Edge';
        $browserVersion = $m[1];
    } elseif (preg_match('/OPR\/([0-9.]+)/i', $ua, $m) || preg_match('/Opera\/([0-9.]+)/i', $ua, $m)) {
        $browserName = 'Opera';
        $browserVersion = $m[1];
    } elseif (preg_match('/Firefox\/([0-9.]+)/i', $ua, $m)) {
        $browserName = 'Firefox';
        $browserVersion = $m[1];
    } elseif (preg_match('/Chrome\/([0-9.]+)/i', $ua, $m) && !preg_match('/Chromium/i', $ua)) {
        $browserName = 'Chrome';
        $browserVersion = $m[1];
    } elseif (preg_match('/Version\/([0-9.]+).*Safari\//i', $ua, $m)) {
        $browserName = 'Safari';
        $browserVersion = $m[1];
    } elseif (preg_match('/MSIE ([0-9.]+)/i', $ua, $m) || preg_match('/Trident\/.*rv:([0-9.]+)/i', $ua, $m)) {
        $browserName = 'Internet Explorer';
        $browserVersion = $m[1];
    }

    if (preg_match('/Windows NT 10\.0/i', $ua)) {
        $osName = 'Windows';
        $osVersion = '10';
    } elseif (preg_match('/Windows NT 6\.3/i', $ua)) {
        $osName = 'Windows';
        $osVersion = '8.1';
    } elseif (preg_match('/Windows NT 6\.2/i', $ua)) {
        $osName = 'Windows';
        $osVersion = '8';
    } elseif (preg_match('/Windows NT 6\.1/i', $ua)) {
        $osName = 'Windows';
        $osVersion = '7';
    } elseif (preg_match('/Windows/i', $ua)) {
        $osName = 'Windows';
    } elseif (preg_match('/Android ([0-9.]+)/i', $ua, $m)) {
        $osName = 'Android';
        $osVersion = $m[1];
    } elseif (preg_match('/Android/i', $ua)) {
        $osName = 'Android';
    } elseif (preg_match('/iPhone OS ([0-9_]+)/i', $ua, $m) || preg_match('/CPU OS ([0-9_]+)/i', $ua, $m)) {
        $osName = 'iOS';
        $osVersion = str_replace('_', '.', $m[1]);
    } elseif (preg_match('/iPad|iPhone|iPod/i', $ua)) {
        $osName = 'iOS';
    } elseif (preg_match('/Mac OS X ([0-9_]+)/i', $ua, $m)) {
        $osName = 'macOS';
        $osVersion = str_replace('_', '.', $m[1]);
    } elseif (preg_match('/Mac OS X/i', $ua)) {
        $osName = 'macOS';
    } elseif (preg_match('/CrOS/i', $ua)) {
        $osName = 'Chrome OS';
    } elseif (preg_match('/Linux/i', $ua)) {
        $osName = 'Linux';
    }

    if (preg_match('/bot|crawl|spider|slurp|bingpreview/i', $ua)) {
        $deviceType = 'bot';
    } elseif (preg_match('/iPad|Tablet|PlayBook/i', $ua) || (preg_match('/Android/i', $ua) && !preg_match('/Mobile/i', $ua))) {
        $deviceType = 'tablet';
    } elseif (preg_match('/Mobile|iPhone|iPod|Android.*Mobile|Windows Phone/i', $ua)) {
        $deviceType = 'mobile';
    }

    return [
        'browser' => [
            'name' => $browserName,
            'version' => $browserVersion,
        ],
        'os' => [
            'name' => $osName,
            'version' => $osVersion,
        ],
        'device' => [
            'type' => $deviceType,
        ],
    ];
}

function collect_user_agent_info(?string $rawOverride = null, bool $includeRequestContext = true): array
{
    $raw = $rawOverride !== null ? activity_clip($rawOverride, 512) : client_user_agent();
    $parsed = parse_user_agent_parts($raw);

    $info = [
        'raw' => $raw,
        'browser' => $parsed['browser'],
        'os' => $parsed['os'],
        'device' => $parsed['device'],
        'accept_language' => '',
        'client_hints' => [
            'ua' => '',
            'platform' => '',
            'mobile' => '',
        ],
        'client' => [
            'language' => '',
            'timezone' => '',
            'screen' => '',
            'platform' => '',
        ],
    ];

    if ($includeRequestContext) {
        $info['accept_language'] = request_server_header('Accept-Language', 120);
        $info['client_hints'] = [
            'ua' => request_server_header('Sec-CH-UA', 255),
            'platform' => request_server_header('Sec-CH-UA-Platform', 80),
            'mobile' => request_server_header('Sec-CH-UA-Mobile', 10),
        ];
        $info['client'] = [
            'language' => request_server_header('X-Client-Language', 40),
            'timezone' => request_server_header('X-Client-Timezone', 80),
            'screen' => request_server_header('X-Client-Screen', 40),
            'platform' => request_server_header('X-Client-Platform', 80),
        ];
    }

    return $info;
}

function decode_user_agent_info(mixed $raw): array
{
    if (is_array($raw)) {
        return $raw;
    }
    if (!is_string($raw) || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function write_activity_log(
    array $actor,
    string $action,
    string $description,
    string $entityType = '',
    ?int $entityId = null,
    ?string $ipAddress = null,
    ?string $userAgent = null,
    bool $includeRequestContext = true
): void {
    try {
        $userId = isset($actor['id']) ? (int) $actor['id'] : 0;
        $userIdParam = $userId > 0 ? $userId : null;
        $username = substr((string) ($actor['username'] ?? ''), 0, 64);
        $fullName = substr(activity_actor_name($actor), 0, 120);
        $entityType = substr($entityType, 0, 30);
        $entityIdParam = ($entityId !== null && $entityId > 0) ? $entityId : null;
        $ip = $ipAddress !== null ? substr($ipAddress, 0, 45) : client_ip();
        $action = substr($action, 0, 40);
        $uaInfo = collect_user_agent_info($userAgent, $includeRequestContext);
        $uaJson = json_encode($uaInfo, JSON_UNESCAPED_UNICODE);
        if ($uaJson === false) {
            $uaJson = '{}';
        }

        $stmt = db()->prepare(
            'INSERT INTO ati_activity_logs
                (user_id, username, full_name, action, entity_type, entity_id, description, ip_address, user_agent_info)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->bind_param(
            'issssisss',
            $userIdParam,
            $username,
            $fullName,
            $action,
            $entityType,
            $entityIdParam,
            $description,
            $ip,
            $uaJson
        );
        $stmt->execute();
        $stmt->close();
    } catch (Throwable $e) {
        // ثبت لاگ نباید عملیات اصلی را متوقف کند.
    }
}

function log_failed_login(string $username, ?array $user, string $reason): void
{
    $actor = [
        'id' => $user ? (int) ($user['id'] ?? 0) : 0,
        'username' => $username !== '' ? $username : (string) ($user['username'] ?? ''),
        'first_name' => (string) ($user['first_name'] ?? ''),
        'last_name' => (string) ($user['last_name'] ?? ''),
        'full_name' => (string) ($user['full_name'] ?? ''),
    ];
    write_activity_log($actor, 'login_failed', $reason, 'session', null);
}

function log_session_expiry(array $row): void
{
    write_activity_log(
        [
            'id' => (int) ($row['user_id'] ?? $row['id'] ?? 0),
            'username' => (string) ($row['username'] ?? ''),
            'first_name' => (string) ($row['first_name'] ?? ''),
            'last_name' => (string) ($row['last_name'] ?? ''),
            'full_name' => (string) ($row['full_name'] ?? ''),
        ],
        'session_expire',
        'خروج به‌خاطر انقضای نشست',
        'session',
        isset($row['session_id']) ? (int) $row['session_id'] : (isset($row['id']) && isset($row['user_id']) ? (int) $row['id'] : null),
        (string) ($row['ip_address'] ?? ''),
        (string) ($row['user_agent'] ?? ''),
        false
    );
}

function public_activity_log(array $row): array
{
    $action = (string) ($row['action'] ?? '');
    $uaInfo = decode_user_agent_info($row['user_agent_info'] ?? null);
    $browser = is_array($uaInfo['browser'] ?? null) ? $uaInfo['browser'] : [];
    $os = is_array($uaInfo['os'] ?? null) ? $uaInfo['os'] : [];
    $device = is_array($uaInfo['device'] ?? null) ? $uaInfo['device'] : [];
    $client = is_array($uaInfo['client'] ?? null) ? $uaInfo['client'] : [];

    return [
        'id' => (int) $row['id'],
        'user_id' => $row['user_id'] !== null ? (int) $row['user_id'] : null,
        'username' => (string) $row['username'],
        'full_name' => (string) $row['full_name'],
        'action' => $action,
        'action_label' => activity_action_label($action),
        'entity_type' => (string) $row['entity_type'],
        'entity_id' => $row['entity_id'] !== null ? (int) $row['entity_id'] : null,
        'description' => (string) $row['description'],
        'ip_address' => (string) $row['ip_address'],
        'user_agent_info' => $uaInfo,
        'user_agent_raw' => (string) ($uaInfo['raw'] ?? ''),
        'browser_name' => (string) ($browser['name'] ?? ''),
        'browser_version' => (string) ($browser['version'] ?? ''),
        'os_name' => (string) ($os['name'] ?? ''),
        'os_version' => (string) ($os['version'] ?? ''),
        'device_type' => (string) ($device['type'] ?? ''),
        'accept_language' => (string) ($uaInfo['accept_language'] ?? ''),
        'client_language' => (string) ($client['language'] ?? ''),
        'client_timezone' => (string) ($client['timezone'] ?? ''),
        'client_screen' => (string) ($client['screen'] ?? ''),
        'client_platform' => (string) ($client['platform'] ?? ''),
        'created_at' => (string) $row['created_at'],
    ];
}

function list_activity_logs(int $limit = 1000): array
{
    $limit = max(1, min($limit, 1000));
    $stmt = db()->prepare(
        'SELECT id, user_id, username, full_name, action, entity_type, entity_id, description, ip_address, user_agent_info, created_at
         FROM ati_activity_logs
         ORDER BY created_at DESC, id DESC
         LIMIT ?'
    );
    $stmt->bind_param('i', $limit);
    $stmt->execute();
    $result = $stmt->get_result();
    $rows = [];
    while ($row = $result->fetch_assoc()) {
        $rows[] = public_activity_log($row);
    }
    $stmt->close();
    return $rows;
}
