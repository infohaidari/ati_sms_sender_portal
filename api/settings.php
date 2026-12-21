<?php
declare(strict_types=1);

require __DIR__ . '/lib/bootstrap.php';

$action = request_value('action');

try {
    if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'branding') {
        json_ok(branding_payload(load_settings()));
    }

    require_admin();

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        json_ok(branding_payload(load_settings()));
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        json_error('روش درخواست نامعتبر است.', 405, 'method');
    }

    $json = read_json_body();
    $orgName = request_value('org_name', $json);
    $orgDetails = request_value('org_details', $json);

    if ($orgName === '') {
        json_error('نام موسسه را وارد کنید.', 422, 'validation');
    }
    if (mb_strlen($orgName) > 160) {
        json_error('نام موسسه طولانی است.', 422, 'validation');
    }
    if (mb_strlen($orgDetails) > 255) {
        json_error('مشخصات موسسه طولانی است.', 422, 'validation');
    }

    $current = load_settings();
    $logoPath = $current['logo_path'] ?: 'uploads/logo/default.svg';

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

    $stmt = db()->prepare(
        'UPDATE settings SET org_name = ?, org_details = ?, logo_path = ? WHERE id = 1'
    );
    $stmt->bind_param('sss', $orgName, $orgDetails, $logoPath);
    $stmt->execute();
    $stmt->close();

    json_ok(branding_payload(load_settings()));
} catch (Throwable $e) {
    json_error('ذخیره تنظیمات انجام نشد.', 500, 'server');
}
