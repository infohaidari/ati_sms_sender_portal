<?php
declare(strict_types=1);

require __DIR__ . '/lib/bootstrap.php';
require __DIR__ . '/lib/melipayamak.php';

$action = request_value('action');
$json = [];

try {
    if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'branding') {
        json_ok(branding_payload(load_settings()));
    }

    require_admin();

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        json_ok(settings_payload());
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        json_error('روش درخواست نامعتبر است.', 405, 'method');
    }

    $json = read_json_body();
    if ($action === '') {
        $action = request_value('action', $json);
    }

    if ($action === 'save_sms') {
        save_sms_settings($json);
    }

    if ($action === '' || $action === 'save_institute') {
        save_institute_settings($json);
    }

    json_error('عملیات تنظیمات نامعتبر است.', 422, 'validation');
} catch (Throwable $e) {
    json_error('ذخیره تنظیمات انجام نشد.', 500, 'server');
}

function request_raw_value(string $key, array $json = []): string
{
    if (isset($_POST[$key])) {
        return (string) $_POST[$key];
    }
    if (isset($json[$key])) {
        return (string) $json[$key];
    }
    if (isset($_GET[$key])) {
        return (string) $_GET[$key];
    }
    return '';
}

function save_institute_settings(array $json): never
{
    $orgName = request_value('org_name', $json);

    if ($orgName === '') {
        json_error('نام موسسه را وارد کنید.', 422, 'validation');
    }
    if (mb_strlen($orgName) > 160) {
        json_error('نام موسسه طولانی است.', 422, 'validation');
    }

    $current = load_settings();
    $logoPath = $current['logo_path'];

    if (isset($_FILES['logo']) && is_array($_FILES['logo']) && (int) $_FILES['logo']['error'] !== UPLOAD_ERR_NO_FILE) {
        $file = $_FILES['logo'];
        if ((int) $file['error'] !== UPLOAD_ERR_OK) {
            json_error('بارگذاری آرم انجام نشد.', 422, 'upload');
        }
        if ((int) $file['size'] > 2 * 1024 * 1024) {
            json_error('حجم آرم نباید بیشتر از ۲ مگابایت باشد.', 422, 'upload');
        }

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($file['tmp_name']) ?: '';
        $map = [
            'image/png' => 'png',
            'image/jpeg' => 'jpg',
            'image/webp' => 'webp',
            'image/svg+xml' => 'svg',
        ];
        if (!isset($map[$mime])) {
            json_error('فرمت آرم باید PNG، JPG، WEBP یا SVG باشد.', 422, 'upload');
        }

        $ext = $map[$mime];
        $dir = dirname(__DIR__) . '/uploads/logo';
        if (!is_dir($dir) && !mkdir($dir, 0775, true) && !is_dir($dir)) {
            json_error('پوشه آرم در دسترس نیست.', 500, 'upload');
        }

        foreach (glob($dir . '/custom.*') ?: [] as $old) {
            if (is_file($old)) {
                @unlink($old);
            }
        }

        $relative = 'uploads/logo/custom.' . $ext;
        $target = dirname(__DIR__) . '/' . $relative;
        if (!move_uploaded_file($file['tmp_name'], $target)) {
            json_error('ذخیره آرم انجام نشد.', 500, 'upload');
        }
        $logoPath = $relative;
    }

    save_config_group('config', [
        'txt_markaz_name' => $orgName,
        'logo_path' => $logoPath,
    ]);

    json_ok(settings_payload());
}

function save_sms_settings(array $json): never
{
    $username = request_value('txt_sms_user_name_maktabsoft', $json);
    $password = request_raw_value('txt_sms_password_maktabsoft', $json);
    $source = request_value('txt_sms_source_maktabsoft', $json);
    $url = request_value('txt_sms_url_send_maktabsoft', $json);
    $defaultUrl = config_defaults()['config_sms']['txt_sms_url_send_maktabsoft'];

    if ($username === '') {
        json_error('نام کاربری پنل ملی‌پیامک را وارد کنید.', 422, 'validation');
    }
    if ($password === '') {
        json_error('رمز عبور پنل ملی‌پیامک را وارد کنید.', 422, 'validation');
    }
    if ($source === '') {
        json_error('شماره مبدا را وارد کنید.', 422, 'validation');
    }
    if ($url === '') {
        $url = $defaultUrl;
    }

    if (mb_strlen($username) > 100) {
        json_error('نام کاربری طولانی است.', 422, 'validation');
    }
    if (mb_strlen($password) > 200) {
        json_error('رمز عبور طولانی است.', 422, 'validation');
    }
    if (mb_strlen($source) > 40) {
        json_error('شماره مبدا طولانی است.', 422, 'validation');
    }
    if (mb_strlen($url) > 255) {
        json_error('آدرس سرور طولانی است.', 422, 'validation');
    }

    $source = normalize_sms_source($source, $username, $password);

    save_config_group('config_sms', [
        'txt_sms_user_name_maktabsoft' => $username,
        'txt_sms_password_maktabsoft' => $password,
        'txt_sms_source_maktabsoft' => $source,
        'txt_sms_url_send_maktabsoft' => $url,
    ]);

    json_ok(settings_payload());
}
