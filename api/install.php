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

function table_exists(mysqli $db, string $table): bool
{
    $stmt = $db->prepare(
        'SELECT COUNT(*) AS total
         FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = ?'
    );
    $stmt->bind_param('s', $table);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return (int) ($row['total'] ?? 0) > 0;
}

function config_key_exists(mysqli $db, string $group, string $key): bool
{
    $stmt = $db->prepare(
        'SELECT COUNT(*) AS total
         FROM `ati_configuration`
         WHERE `group` = ? AND `key` = ? AND `attribute` = \'\' AND `group2` = \'\''
    );
    $stmt->bind_param('ss', $group, $key);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return (int) ($row['total'] ?? 0) > 0;
}

function upsert_config_value(mysqli $db, string $group, string $key, string $value): void
{
    $stmt = $db->prepare(
        'INSERT INTO `ati_configuration` (`group`, `key`, `attribute`, `value`, `group2`)
         VALUES (?, ?, \'\', ?, \'\')
         ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)'
    );
    $stmt->bind_param('sss', $group, $key, $value);
    $stmt->execute();
    $stmt->close();
}

function seed_config_value_if_missing(mysqli $db, string $group, string $key, string $value): void
{
    if (!config_key_exists($db, $group, $key)) {
        upsert_config_value($db, $group, $key, $value);
    }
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

function table_row_count(mysqli $db, string $table): int
{
    $result = $db->query('SELECT COUNT(*) AS total FROM `' . $table . '`');
    $row = $result->fetch_assoc();
    $result->free();
    return (int) ($row['total'] ?? 0);
}

function rename_table_with_prefix(mysqli $db, string $oldName, string $newName): void
{
    $oldExists = table_exists($db, $oldName);
    $newExists = table_exists($db, $newName);

    if ($oldExists && !$newExists) {
        $db->query('RENAME TABLE `' . $oldName . '` TO `' . $newName . '`');
        out('جدول ' . $oldName . ' به ' . $newName . ' تغییر نام یافت.');
        return;
    }

    if ($oldExists && $newExists) {
        if (table_row_count($db, $newName) === 0) {
            $db->query('DROP TABLE `' . $newName . '`');
            $db->query('RENAME TABLE `' . $oldName . '` TO `' . $newName . '`');
            out('جدول ' . $oldName . ' به ' . $newName . ' تغییر نام یافت.');
            return;
        }
        throw new RuntimeException(
            'هر دو جدول ' . $oldName . ' و ' . $newName . ' داده دارند و تغییر نام ممکن نیست.'
        );
    }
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

    rename_table_with_prefix($server, 'users', 'ati_users');
    rename_table_with_prefix($server, 'sessions', 'ati_sessions');
    rename_table_with_prefix($server, 'contact_groups', 'ati_contact_groups');
    rename_table_with_prefix($server, 'contacts', 'ati_contacts');
    rename_table_with_prefix($server, 'sms_logs', 'ati_sms_logs');

    $server->query(
        'CREATE TABLE IF NOT EXISTS `ati_users` (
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

    if (!column_exists($server, 'ati_users', 'first_name')) {
        $server->query("ALTER TABLE `ati_users` ADD COLUMN `first_name` VARCHAR(60) NOT NULL DEFAULT '' AFTER `password_hash`");
        out('ستون نام به جدول کاربران اضافه شد.');
    }
    if (!column_exists($server, 'ati_users', 'last_name')) {
        $server->query("ALTER TABLE `ati_users` ADD COLUMN `last_name` VARCHAR(60) NOT NULL DEFAULT '' AFTER `first_name`");
        out('ستون نام خانوادگی به جدول کاربران اضافه شد.');
    }
    if (!column_exists($server, 'ati_users', 'access_level')) {
        $server->query("ALTER TABLE `ati_users` ADD COLUMN `access_level` ENUM('admin', 'operator') NOT NULL DEFAULT 'operator' AFTER `full_name`");
        out('ستون سطح دسترسی به جدول کاربران اضافه شد.');
    }

    $result = $server->query('SELECT id, username, full_name, first_name, last_name, access_level FROM ati_users');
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
                'UPDATE ati_users SET first_name = ?, last_name = ?, full_name = ?, access_level = ? WHERE id = ?'
            );
            $stmt->bind_param('ssssi', $first, $last, $full, $level, $id);
            $stmt->execute();
            $stmt->close();
        }
    }
    $result->free();

    $server->query(
        'CREATE TABLE IF NOT EXISTS `ati_sessions` (
          `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
          `user_id` INT UNSIGNED NOT NULL,
          `token_hash` CHAR(64) NOT NULL,
          `ip_address` VARCHAR(45) NOT NULL DEFAULT \'\',
          `user_agent` VARCHAR(512) NOT NULL DEFAULT \'\',
          `expires_at` DATETIME NOT NULL,
          `last_activity_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          UNIQUE KEY `uq_sessions_token_hash` (`token_hash`),
          KEY `idx_sessions_user_id` (`user_id`),
          KEY `idx_sessions_expires_at` (`expires_at`),
          KEY `idx_sessions_last_activity_at` (`last_activity_at`),
          CONSTRAINT `fk_sessions_user`
            FOREIGN KEY (`user_id`) REFERENCES `ati_users` (`id`)
            ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    if (!column_exists($server, 'ati_sessions', 'ip_address')) {
        $server->query("ALTER TABLE `ati_sessions` ADD COLUMN `ip_address` VARCHAR(45) NOT NULL DEFAULT '' AFTER `token_hash`");
        out('ستون آی‌پی به جدول نشست‌ها اضافه شد.');
    }
    if (!column_exists($server, 'ati_sessions', 'user_agent')) {
        $server->query("ALTER TABLE `ati_sessions` ADD COLUMN `user_agent` VARCHAR(512) NOT NULL DEFAULT '' AFTER `ip_address`");
        out('ستون مرورگر به جدول نشست‌ها اضافه شد.');
    }
    if (!column_exists($server, 'ati_sessions', 'last_activity_at')) {
        $server->query("ALTER TABLE `ati_sessions` ADD COLUMN `last_activity_at` DATETIME NULL AFTER `expires_at`");
        $server->query('UPDATE `ati_sessions` SET `last_activity_at` = `created_at` WHERE `last_activity_at` IS NULL');
        $server->query('ALTER TABLE `ati_sessions` MODIFY COLUMN `last_activity_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP');
        out('ستون آخرین فعالیت به جدول نشست‌ها اضافه شد.');
    }

    $indexCheck = $server->query("SHOW INDEX FROM `ati_sessions` WHERE Key_name = 'idx_sessions_last_activity_at'");
    if ($indexCheck && $indexCheck->num_rows === 0) {
        $server->query('ALTER TABLE `ati_sessions` ADD KEY `idx_sessions_last_activity_at` (`last_activity_at`)');
        out('ایندکس آخرین فعالیت به جدول نشست‌ها اضافه شد.');
    }
    if ($indexCheck) {
        $indexCheck->free();
    }

    $server->query(
        'CREATE TABLE IF NOT EXISTS `ati_configuration` (
          `group` VARCHAR(100) NOT NULL DEFAULT \'\',
          `key` VARCHAR(100) NOT NULL DEFAULT \'\',
          `attribute` VARCHAR(50) NOT NULL DEFAULT \'\',
          `value` MEDIUMTEXT NOT NULL,
          `group2` VARCHAR(50) NOT NULL DEFAULT \'\',
          PRIMARY KEY (`group`, `key`, `attribute`, `group2`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    $server->query(
        'CREATE TABLE IF NOT EXISTS `ati_contact_groups` (
          `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
          `name` VARCHAR(80) NOT NULL,
          `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          UNIQUE KEY `uq_contact_groups_name` (`name`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    $server->query(
        'CREATE TABLE IF NOT EXISTS `ati_contacts` (
          `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
          `group_id` INT UNSIGNED NOT NULL,
          `name` VARCHAR(120) NOT NULL,
          `phone` VARCHAR(20) NOT NULL,
          `title` VARCHAR(120) NOT NULL DEFAULT \'\',
          `description` TEXT NOT NULL,
          `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          KEY `idx_contacts_group_name` (`group_id`, `name`),
          KEY `idx_contacts_phone` (`phone`),
          CONSTRAINT `fk_contacts_group`
            FOREIGN KEY (`group_id`) REFERENCES `ati_contact_groups` (`id`)
            ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );
    if (!column_exists($server, 'ati_contacts', 'title')) {
        $server->query("ALTER TABLE `ati_contacts` ADD COLUMN `title` VARCHAR(120) NOT NULL DEFAULT '' AFTER `phone`");
        out('ستون عنوان به جدول مخاطبین اضافه شد.');
    }
    if (!column_exists($server, 'ati_contacts', 'description')) {
        $server->query('ALTER TABLE `ati_contacts` ADD COLUMN `description` TEXT NULL AFTER `title`');
        $server->query("UPDATE `ati_contacts` SET `description` = '' WHERE `description` IS NULL");
        $server->query('ALTER TABLE `ati_contacts` MODIFY COLUMN `description` TEXT NOT NULL');
        out('ستون توضیحات به جدول مخاطبین اضافه شد.');
    }

    $server->query(
        'CREATE TABLE IF NOT EXISTS `ati_sms_logs` (
          `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
          `user_id` INT UNSIGNED NOT NULL,
          `group_id` INT UNSIGNED NULL DEFAULT NULL,
          `recipient_name` VARCHAR(120) NOT NULL DEFAULT \'\',
          `recipient_phone` VARCHAR(20) NOT NULL DEFAULT \'\',
          `group_name` VARCHAR(80) NOT NULL DEFAULT \'\',
          `message` TEXT NOT NULL,
          `status` ENUM(\'sent\', \'failed\') NOT NULL,
          `provider_id` VARCHAR(64) NOT NULL DEFAULT \'\',
          `error_message` VARCHAR(255) NOT NULL DEFAULT \'\',
          `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          KEY `idx_sms_logs_user_id` (`user_id`),
          KEY `idx_sms_logs_created_at` (`created_at`),
          KEY `idx_sms_logs_group_id` (`group_id`),
          CONSTRAINT `fk_sms_logs_user`
            FOREIGN KEY (`user_id`) REFERENCES `ati_users` (`id`)
            ON DELETE CASCADE,
          CONSTRAINT `fk_sms_logs_group`
            FOREIGN KEY (`group_id`) REFERENCES `ati_contact_groups` (`id`)
            ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    $server->query(
        'CREATE TABLE IF NOT EXISTS `ati_activity_logs` (
          `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
          `user_id` INT UNSIGNED NULL DEFAULT NULL,
          `username` VARCHAR(64) NOT NULL DEFAULT \'\',
          `full_name` VARCHAR(120) NOT NULL DEFAULT \'\',
          `action` VARCHAR(40) NOT NULL,
          `entity_type` VARCHAR(30) NOT NULL DEFAULT \'\',
          `entity_id` INT UNSIGNED NULL DEFAULT NULL,
          `description` TEXT NOT NULL,
          `ip_address` VARCHAR(45) NOT NULL DEFAULT \'\',
          `user_agent_info` JSON NULL DEFAULT NULL,
          `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          KEY `idx_activity_logs_created_at` (`created_at`),
          KEY `idx_activity_logs_user_id` (`user_id`),
          KEY `idx_activity_logs_action` (`action`),
          CONSTRAINT `fk_activity_logs_user`
            FOREIGN KEY (`user_id`) REFERENCES `ati_users` (`id`)
            ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );
    if (!column_exists($server, 'ati_activity_logs', 'user_agent_info')) {
        $server->query('ALTER TABLE `ati_activity_logs` ADD COLUMN `user_agent_info` JSON NULL DEFAULT NULL AFTER `ip_address`');
        out('ستون اطلاعات مرورگر به جدول لاگ فعالیت اضافه شد.');
    }
    out('جدول لاگ فعالیت کاربر آماده است.');

    $groupCount = $server->query('SELECT COUNT(*) AS total FROM ati_contact_groups')->fetch_assoc();
    if ((int) ($groupCount['total'] ?? 0) === 0) {
        $defaultGroup = 'عمومی';
        $stmt = $server->prepare('INSERT INTO ati_contact_groups (name) VALUES (?)');
        $stmt->bind_param('s', $defaultGroup);
        $stmt->execute();
        $stmt->close();
        out('گروه پیش‌فرض دفترچه تلفن ساخته شد: عمومی');
    }

    $adminUser = 'admin';
    $adminPass = 'Admin@123';
    $adminFirst = 'مدیر';
    $adminLast = 'سیستم';
    $adminName = 'مدیر سیستم';
    $adminLevel = 'admin';
    $hash = password_hash($adminPass, PASSWORD_DEFAULT);

    $stmt = $server->prepare('SELECT id FROM ati_users WHERE username = ? LIMIT 1');
    $stmt->bind_param('s', $adminUser);
    $stmt->execute();
    $exists = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$exists) {
        $stmt = $server->prepare(
            'INSERT INTO ati_users (username, password_hash, first_name, last_name, full_name, access_level, is_active)
             VALUES (?, ?, ?, ?, ?, ?, 1)'
        );
        $stmt->bind_param('ssssss', $adminUser, $hash, $adminFirst, $adminLast, $adminName, $adminLevel);
        $stmt->execute();
        $stmt->close();
        out('کاربر مدیر ساخته شد: admin / Admin@123');
    } else {
        $stmt = $server->prepare(
            "UPDATE ati_users SET access_level = 'admin' WHERE username = ?"
        );
        $stmt->bind_param('s', $adminUser);
        $stmt->execute();
        $stmt->close();
        out('کاربر مدیر از قبل وجود دارد.');
    }

    $orgName = 'موسسه آتیه سازان';
    $orgDetails = 'پورتال ارسال پیامک';
    $logoPath = 'uploads/logo/default.svg';
    $smsUrl = 'http://api.payamak-panel.com/post/send.asmx';

    if (table_exists($server, 'settings')) {
        $legacy = $server->query('SELECT org_name, org_details, logo_path FROM settings WHERE id = 1 LIMIT 1');
        $legacyRow = $legacy ? $legacy->fetch_assoc() : null;
        if ($legacy) {
            $legacy->free();
        }
        if ($legacyRow) {
            $migratedName = trim((string) ($legacyRow['org_name'] ?? ''));
            $migratedDetails = trim((string) ($legacyRow['org_details'] ?? ''));
            $migratedLogo = trim((string) ($legacyRow['logo_path'] ?? ''));
            if ($migratedName !== '') {
                $orgName = $migratedName;
            }
            if ($migratedDetails !== '') {
                $orgDetails = $migratedDetails;
            }
            if ($migratedLogo !== '') {
                $logoPath = $migratedLogo;
            }
            upsert_config_value($server, 'config', 'txt_markaz_name', $orgName);
            upsert_config_value($server, 'config', 'txt_sandogh_info', $orgDetails);
            upsert_config_value($server, 'config', 'logo_path', $logoPath);
            out('تنظیمات موسسه از جدول قبلی منتقل شد.');
        }
        $server->query('DROP TABLE `settings`');
        out('جدول قدیمی settings حذف شد.');
    }

    if (table_exists($server, 'settings_legacy')) {
        $server->query('DROP TABLE `settings_legacy`');
        out('جدول settings_legacy حذف شد.');
    }

    seed_config_value_if_missing($server, 'config', 'txt_markaz_name', $orgName);
    seed_config_value_if_missing($server, 'config', 'txt_sandogh_info', $orgDetails);
    seed_config_value_if_missing($server, 'config', 'logo_path', $logoPath);
    seed_config_value_if_missing($server, 'config_sms', 'txt_sms_user_name_maktabsoft', '');
    seed_config_value_if_missing($server, 'config_sms', 'txt_sms_password_maktabsoft', '');
    seed_config_value_if_missing($server, 'config_sms', 'txt_sms_source_maktabsoft', '');
    seed_config_value_if_missing($server, 'config_sms', 'txt_sms_url_send_maktabsoft', $smsUrl);
    out('تنظیمات موسسه و اپراتور پیامک آماده است.');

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
