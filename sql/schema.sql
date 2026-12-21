CREATE DATABASE IF NOT EXISTS `ati_sms_sender`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `ati_sms_sender`;

CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(64) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `first_name` VARCHAR(60) NOT NULL DEFAULT '',
  `last_name` VARCHAR(60) NOT NULL DEFAULT '',
  `full_name` VARCHAR(120) NOT NULL,
  `access_level` ENUM('admin', 'operator') NOT NULL DEFAULT 'operator',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sessions` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ati_configuration` (
  `group` VARCHAR(100) NOT NULL DEFAULT '',
  `key` VARCHAR(100) NOT NULL DEFAULT '',
  `attribute` VARCHAR(50) NOT NULL DEFAULT '',
  `value` MEDIUMTEXT NOT NULL,
  `group2` VARCHAR(50) NOT NULL DEFAULT '',
  PRIMARY KEY (`group`, `key`, `attribute`, `group2`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
