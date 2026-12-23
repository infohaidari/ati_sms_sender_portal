<?php
declare(strict_types=1);

date_default_timezone_set('Asia/Tehran');

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Authorization, Content-Type, X-Client-Language, X-Client-Timezone, X-Client-Screen, X-Client-Platform');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

function json_ok(array $data = [], int $status = 200): never
{
    http_response_code($status);
    echo json_encode(['result' => 'ok', 'data' => $data], JSON_UNESCAPED_UNICODE);
    exit;
}

function json_error(string $message, int $status = 400, string $code = 'error'): never
{
    http_response_code($status);
    echo json_encode([
        'result' => 'error',
        'data' => [
            'message' => $message,
            'code' => $code,
        ],
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

function db(): mysqli
{
    static $conn = null;
    if ($conn instanceof mysqli) {
        return $conn;
    }

    $cfg = require dirname(__DIR__) . '/config/db.php';
    $conn = new mysqli(
        $cfg['host'],
        $cfg['user'],
        $cfg['pass'],
        $cfg['name'],
        (int) $cfg['port']
    );
    $conn->set_charset($cfg['charset']);
    return $conn;
}

function read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function request_value(string $key, array $json = []): string
{
    if (isset($_POST[$key])) {
        return trim((string) $_POST[$key]);
    }
    if (isset($json[$key])) {
        return trim((string) $json[$key]);
    }
    if (isset($_GET[$key])) {
        return trim((string) $_GET[$key]);
    }
    return '';
}

function client_ip(): string
{
    $ip = trim((string) ($_SERVER['REMOTE_ADDR'] ?? ''));
    if ($ip === '' || filter_var($ip, FILTER_VALIDATE_IP) === false) {
        return '';
    }
    return substr($ip, 0, 45);
}

function client_user_agent(): string
{
    $agent = trim((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''));
    if ($agent === '') {
        return '';
    }
    if (function_exists('mb_substr')) {
        return mb_substr($agent, 0, 512);
    }
    return substr($agent, 0, 512);
}

function session_idle_timeout_sql(): string
{
    return '1 HOUR';
}

function claim_expired_session(int $sessionId): bool
{
    $stmt = db()->prepare(
        'DELETE FROM ati_sessions
         WHERE id = ?
           AND last_activity_at <= DATE_SUB(NOW(), INTERVAL ' . session_idle_timeout_sql() . ')'
    );
    $stmt->bind_param('i', $sessionId);
    $stmt->execute();
    $claimed = $stmt->affected_rows === 1;
    $stmt->close();
    return $claimed;
}

function prune_expired_sessions(): void
{
    $result = db()->query(
        'SELECT s.id AS session_id, s.user_id, s.ip_address, s.user_agent,
                u.username, u.first_name, u.last_name, u.full_name
         FROM ati_sessions s
         INNER JOIN ati_users u ON u.id = s.user_id
         WHERE s.last_activity_at <= DATE_SUB(NOW(), INTERVAL ' . session_idle_timeout_sql() . ')'
    );
    while ($row = $result->fetch_assoc()) {
        $sessionId = (int) $row['session_id'];
        if (claim_expired_session($sessionId)) {
            log_session_expiry($row);
        }
    }
    $result->free();
}

function touch_session(int $sessionId): void
{
    $ip = client_ip();
    $stmt = db()->prepare(
        'UPDATE ati_sessions
         SET last_activity_at = NOW(),
             expires_at = DATE_ADD(NOW(), INTERVAL ' . session_idle_timeout_sql() . '),
             ip_address = ?
         WHERE id = ?'
    );
    $stmt->bind_param('si', $ip, $sessionId);
    $stmt->execute();
    $stmt->close();
}

function bearer_token(): ?string
{
    $header = $_SERVER['HTTP_AUTHORIZATION']
        ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
        ?? '';

    if ($header === '' && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        foreach ($headers as $name => $value) {
            if (strcasecmp((string) $name, 'Authorization') === 0) {
                $header = (string) $value;
                break;
            }
        }
    }

    if (preg_match('/Bearer\s+(\S+)/i', $header, $m)) {
        return $m[1];
    }
    return null;
}

function app_base_url(): string
{
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || ((int) ($_SERVER['SERVER_PORT'] ?? 80) === 443);
    $scheme = $https ? 'https' : 'http';
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
    $script = str_replace('\\', '/', (string) ($_SERVER['SCRIPT_NAME'] ?? ''));
    $apiPos = strpos($script, '/api/');
    $base = $apiPos === false ? rtrim(dirname($script), '/') : substr($script, 0, $apiPos);
    return $scheme . '://' . $host . $base;
}

function public_file_url(string $relativePath): string
{
    $relativePath = ltrim(str_replace('\\', '/', $relativePath), '/');
    return app_base_url() . '/' . $relativePath;
}

function compose_full_name(string $firstName, string $lastName): string
{
    return trim($firstName . ' ' . $lastName);
}

function public_user(array $row): array
{
    $firstName = trim((string) ($row['first_name'] ?? ''));
    $lastName = trim((string) ($row['last_name'] ?? ''));
    $fullName = trim((string) ($row['full_name'] ?? ''));
    if ($fullName === '') {
        $fullName = compose_full_name($firstName, $lastName);
    }

    $access = (string) ($row['access_level'] ?? 'operator');
    if ($access !== 'admin' && $access !== 'operator') {
        $access = 'operator';
    }

    return [
        'id' => (int) $row['id'],
        'username' => (string) $row['username'],
        'first_name' => $firstName,
        'last_name' => $lastName,
        'full_name' => $fullName,
        'access_level' => $access,
    ];
}

function current_user(): array
{
    $token = bearer_token();
    if ($token === null || $token === '') {
        json_error('نشست شما معتبر نیست. دوباره وارد شوید.', 401, 'unauthorized');
    }

    $hash = hash('sha256', $token);
    $stmt = db()->prepare(
        'SELECT u.id, u.username, u.first_name, u.last_name, u.full_name, u.access_level, u.is_active,
                s.id AS session_id, s.ip_address, s.user_agent,
                (s.last_activity_at > DATE_SUB(NOW(), INTERVAL ' . session_idle_timeout_sql() . ')) AS session_active
         FROM ati_sessions s
         INNER JOIN ati_users u ON u.id = s.user_id
         WHERE s.token_hash = ?
         LIMIT 1'
    );
    $stmt->bind_param('s', $hash);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$row) {
        json_error('نشست شما منقضی شده است. دوباره وارد شوید.', 401, 'unauthorized');
    }
    if ((int) $row['session_active'] !== 1) {
        $sessionId = (int) $row['session_id'];
        if (claim_expired_session($sessionId)) {
            log_session_expiry($row);
        }
        json_error('نشست شما منقضی شده است. دوباره وارد شوید.', 401, 'unauthorized');
    }
    if ((int) $row['is_active'] !== 1) {
        json_error('حساب کاربری شما غیرفعال است.', 403, 'inactive');
    }

    $sessionId = (int) $row['session_id'];
    touch_session($sessionId);

    $user = public_user($row);
    $user['session_id'] = $sessionId;
    return $user;
}

function require_admin(): array
{
    $user = current_user();
    if (($user['access_level'] ?? '') !== 'admin') {
        json_error('شما به این بخش دسترسی ندارید.', 403, 'forbidden');
    }
    return $user;
}

function config_defaults(): array
{
    return [
        'config' => [
            'txt_markaz_name' => '',
            'txt_sandogh_info' => 'پورتال ارسال پیامک',
            'logo_path' => '',
        ],
        'config_sms' => [
            'txt_sms_user_name_maktabsoft' => '',
            'txt_sms_password_maktabsoft' => '',
            'txt_sms_source_maktabsoft' => '',
            'txt_sms_url_send_maktabsoft' => 'http://api.payamak-panel.com/post/send.asmx',
        ],
    ];
}

function stringify_config_value(mixed $value): string
{
    if (is_bool($value)) {
        return $value ? '1' : '0';
    }
    if (is_array($value) || is_object($value)) {
        return json_encode($value, JSON_UNESCAPED_UNICODE) ?: '';
    }
    if ($value === null) {
        return '';
    }
    return (string) $value;
}

function load_config_group(string $group): array
{
    $defaults = config_defaults()[$group] ?? [];
    $map = $defaults;

    $stmt = db()->prepare(
        'SELECT `key`, `value` FROM `ati_configuration` WHERE `group` = ?'
    );
    $stmt->bind_param('s', $group);
    $stmt->execute();
    $result = $stmt->get_result();
    while ($row = $result->fetch_assoc()) {
        $map[(string) $row['key']] = (string) $row['value'];
    }
    $stmt->close();

    return $map;
}

function save_config_group(string $group, array $map): void
{
    if ($map === []) {
        return;
    }

    $stmt = db()->prepare(
        'INSERT INTO `ati_configuration` (`group`, `key`, `attribute`, `value`, `group2`)
         VALUES (?, ?, \'\', ?, \'\')
         ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)'
    );

    foreach ($map as $key => $value) {
        $configKey = (string) $key;
        $configValue = stringify_config_value($value);
        $stmt->bind_param('sss', $group, $configKey, $configValue);
        $stmt->execute();
    }
    $stmt->close();
}

function load_settings(): array
{
    $config = load_config_group('config');
    $defaults = config_defaults()['config'];

    return [
        'org_name' => trim((string) ($config['txt_markaz_name'] ?? '')),
        'org_details' => trim((string) ($config['txt_sandogh_info'] ?? '')) !== ''
            ? trim((string) $config['txt_sandogh_info'])
            : $defaults['txt_sandogh_info'],
        'logo_path' => trim((string) ($config['logo_path'] ?? '')),
    ];
}

function load_sms_settings(): array
{
    $sms = load_config_group('config_sms');
    $defaults = config_defaults()['config_sms'];

    return [
        'txt_sms_user_name_maktabsoft' => (string) ($sms['txt_sms_user_name_maktabsoft'] ?? $defaults['txt_sms_user_name_maktabsoft']),
        'txt_sms_password_maktabsoft' => (string) ($sms['txt_sms_password_maktabsoft'] ?? $defaults['txt_sms_password_maktabsoft']),
        'txt_sms_source_maktabsoft' => (string) ($sms['txt_sms_source_maktabsoft'] ?? $defaults['txt_sms_source_maktabsoft']),
        'txt_sms_url_send_maktabsoft' => ($sms['txt_sms_url_send_maktabsoft'] ?? '') !== ''
            ? (string) $sms['txt_sms_url_send_maktabsoft']
            : $defaults['txt_sms_url_send_maktabsoft'],
    ];
}

function settings_payload(): array
{
    return [
        'institute' => branding_payload(load_settings()),
        'sms' => load_sms_settings(),
    ];
}

function branding_payload(array $settings): array
{
    $logoPath = trim((string) ($settings['logo_path'] ?? ''));
    $logoUrl = '';
    if ($logoPath !== '') {
        $absolute = dirname(__DIR__, 2) . '/' . ltrim($logoPath, '/');
        $version = is_file($absolute) ? (string) filemtime($absolute) : (string) time();
        $logoUrl = public_file_url($logoPath) . '?v=' . $version;
    }

    return [
        'org_name' => $settings['org_name'],
        'org_details' => $settings['org_details'],
        'logo_url' => $logoUrl,
    ];
}

require_once __DIR__ . '/activity.php';
