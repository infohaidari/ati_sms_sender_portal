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

function column_exists(mysqli $db, string $table, string $column): bool
{
    $stmt = $db->prepare(
        'SELECT COUNT(*) AS total
         FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = ?
           AND COLUMN_NAME = ?'
    );
    $stmt->bind_param('ss', $table, $column);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return (int) ($row['total'] ?? 0) > 0;
}

function split_full_name(string $fullName): array
{
    $fullName = trim($fullName);
    if ($fullName === '') {
        return ['', ''];
    }
    $parts = preg_split('/\s+/u', $fullName, 2) ?: [$fullName];
    $first = trim((string) ($parts[0] ?? ''));
    $last = trim((string) ($parts[1] ?? ''));
    return [$first, $last];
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
          `first_name` VARCHAR(60) NOT NULL DEFAULT \'\',
          `last_name` VARCHAR(60) NOT NULL DEFAULT \'\',
          `full_name` VARCHAR(120) NOT NULL,
          `access_level` ENUM(\'admin\', \'operator\') NOT NULL DEFAULT \'operator\',
          `is_active` TINYINT(1) NOT NULL DEFAULT 1,
          `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          UNIQUE KEY `uq_users_username` (`username`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    if (!column_exists($server, 'users', 'first_name')) {
        $server->query("ALTER TABLE `users` ADD COLUMN `first_name` VARCHAR(60) NOT NULL DEFAULT '' AFTER `password_hash`");
        out('ستون نام به جدول کاربران اضافه شد.');
    }
    if (!column_exists($server, 'users', 'last_name')) {
        $server->query("ALTER TABLE `users` ADD COLUMN `last_name` VARCHAR(60) NOT NULL DEFAULT '' AFTER `first_name`");
        out('ستون نام خانوادگی به جدول کاربران اضافه شد.');
    }
    if (!column_exists($server, 'users', 'access_level')) {
        $server->query("ALTER TABLE `users` ADD COLUMN `access_level` ENUM('admin', 'operator') NOT NULL DEFAULT 'operator' AFTER `full_name`");
        out('ستون سطح دسترسی به جدول کاربران اضافه شد.');
    }

    $result = $server->query('SELECT id, username, full_name, first_name, last_name, access_level FROM users');
    while ($row = $result->fetch_assoc()) {
        $first = trim((string) $row['first_name']);
        $last = trim((string) $row['last_name']);
        $full = trim((string) $row['full_name']);
        $level = (string) $row['access_level'];
        $changed = false;

        if ($first === '' && $last === '' && $full !== '') {
            [$first, $last] = split_full_name($full);
            $changed = true;
        }
        if ($full === '' && ($first !== '' || $last !== '')) {
            $full = trim($first . ' ' . $last);
            $changed = true;
        }
        if ((string) $row['username'] === 'admin' && $level !== 'admin') {
            $level = 'admin';
            $changed = true;
        }

        if ($changed) {
            $id = (int) $row['id'];
            $stmt = $server->prepare(
                'UPDATE users SET first_name = ?, last_name = ?, full_name = ?, access_level = ? WHERE id = ?'
            );
            $stmt->bind_param('ssssi', $first, $last, $full, $level, $id);
            $stmt->execute();
            $stmt->close();
        }
    }
    $result->free();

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
    $adminFirst = 'مدیر';
    $adminLast = 'سیستم';
    $adminName = 'مدیر سیستم';
    $adminLevel = 'admin';
    $hash = password_hash($adminPass, PASSWORD_DEFAULT);

    $stmt = $server->prepare('SELECT id FROM users WHERE username = ? LIMIT 1');
    $stmt->bind_param('s', $adminUser);
    $stmt->execute();
    $exists = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$exists) {
        $stmt = $server->prepare(
            'INSERT INTO users (username, password_hash, first_name, last_name, full_name, access_level, is_active)
             VALUES (?, ?, ?, ?, ?, ?, 1)'
        );
        $stmt->bind_param('ssssss', $adminUser, $hash, $adminFirst, $adminLast, $adminName, $adminLevel);
        $stmt->execute();
        $stmt->close();
        out('کاربر مدیر ساخته شد: admin / Admin@123');
    } else {
        $stmt = $server->prepare(
            "UPDATE users SET access_level = 'admin' WHERE username = ?"
        );
        $stmt->bind_param('s', $adminUser);
        $stmt->execute();
        $stmt->close();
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
