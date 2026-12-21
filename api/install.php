<?php
declare(strict_types=1);

$isCli = PHP_SAPI === 'cli';
if (!$isCli) {
    header('Content-Type: text/plain; charset=utf-8');
}

function out(string $message): void
{
    echo $message . PHP_EOL;
}

$cfg = require __DIR__ . '/config/db.php';

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

try {
    $server = new mysqli($cfg['host'], $cfg['user'], $cfg['pass'], '', (int) $cfg['port']);
    $server->set_charset($cfg['charset']);

    $dbName = $cfg['name'];
    $server->query(
        "CREATE DATABASE IF NOT EXISTS `{$dbName}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
    );
    $server->select_db($dbName);

    $server->query(
        'CREATE TABLE IF NOT EXISTS `users` (
          `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
          `username` VARCHAR(64) NOT NULL,
          `password_hash` VARCHAR(255) NOT NULL,
          `full_name` VARCHAR(120) NOT NULL,
          `is_active` TINYINT(1) NOT NULL DEFAULT 1,
          `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          UNIQUE KEY `uq_users_username` (`username`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    $server->query(
        'CREATE TABLE IF NOT EXISTS `sessions` (
          `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
          `user_id` INT UNSIGNED NOT NULL,
          `token_hash` CHAR(64) NOT NULL,
          `expires_at` DATETIME NOT NULL,
          `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          UNIQUE KEY `uq_sessions_token_hash` (`token_hash`),
          KEY `idx_sessions_user_id` (`user_id`),
          KEY `idx_sessions_expires_at` (`expires_at`),
          CONSTRAINT `fk_sessions_user`
            FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
            ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    $server->query(
        'CREATE TABLE IF NOT EXISTS `settings` (
          `id` TINYINT UNSIGNED NOT NULL,
          `org_name` VARCHAR(160) NOT NULL,
          `org_details` VARCHAR(255) NOT NULL DEFAULT \'\',
          `logo_path` VARCHAR(255) NOT NULL DEFAULT \'uploads/logo/default.svg\',
          `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    $adminUser = 'admin';
    $adminPass = 'Admin@123';
    $adminName = 'مدیر سیستم';
    $hash = password_hash($adminPass, PASSWORD_DEFAULT);

    $stmt = $server->prepare('SELECT id FROM users WHERE username = ? LIMIT 1');
    $stmt->bind_param('s', $adminUser);
    $stmt->execute();
    $exists = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$exists) {
        $stmt = $server->prepare(
            'INSERT INTO users (username, password_hash, full_name, is_active) VALUES (?, ?, ?, 1)'
        );
        $stmt->bind_param('sss', $adminUser, $hash, $adminName);
        $stmt->execute();
        $stmt->close();
        out('کاربر مدیر ساخته شد: admin / Admin@123');
    } else {
        out('کاربر مدیر از قبل وجود دارد.');
    }

    $orgName = 'موسسه آتیه سازان';
    $orgDetails = 'پورتال ارسال پیامک';
    $logoPath = 'uploads/logo/default.svg';

    $stmt = $server->prepare('SELECT id FROM settings WHERE id = 1 LIMIT 1');
    $stmt->execute();
    $settings = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$settings) {
        $stmt = $server->prepare(
            'INSERT INTO settings (id, org_name, org_details, logo_path) VALUES (1, ?, ?, ?)'
        );
        $stmt->bind_param('sss', $orgName, $orgDetails, $logoPath);
        $stmt->execute();
        $stmt->close();
        out('تنظیمات پیش‌فرض موسسه ذخیره شد.');
    } else {
        out('تنظیمات موسسه از قبل وجود دارد.');
    }

    $logoDir = dirname(__DIR__) . '/uploads/logo';
    if (!is_dir($logoDir) && !mkdir($logoDir, 0775, true) && !is_dir($logoDir)) {
        throw new RuntimeException('ساخت پوشه آرم ممکن نشد.');
    }

    out('نصب با موفقیت انجام شد.');
    out('دیتابیس: ' . $dbName);
} catch (Throwable $e) {
    http_response_code(500);
    out('خطا در نصب: ' . $e->getMessage());
    exit(1);
}
