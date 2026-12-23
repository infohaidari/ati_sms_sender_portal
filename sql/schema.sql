CREATE DATABASE IF NOT EXISTS `ati_sms_sender`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `ati_sms_sender`;

CREATE TABLE IF NOT EXISTS `ati_users` (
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

CREATE TABLE IF NOT EXISTS `ati_sessions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `ip_address` VARCHAR(45) NOT NULL DEFAULT '',
  `user_agent` VARCHAR(512) NOT NULL DEFAULT '',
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ati_configuration` (
  `group` VARCHAR(100) NOT NULL DEFAULT '',
  `key` VARCHAR(100) NOT NULL DEFAULT '',
  `attribute` VARCHAR(50) NOT NULL DEFAULT '',
  `value` MEDIUMTEXT NOT NULL,
  `group2` VARCHAR(50) NOT NULL DEFAULT '',
  PRIMARY KEY (`group`, `key`, `attribute`, `group2`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ati_contact_groups` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(80) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_contact_groups_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ati_contacts` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `group_id` INT UNSIGNED NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `phone` VARCHAR(20) NOT NULL,
  `title` VARCHAR(120) NOT NULL DEFAULT '',
  `description` TEXT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_contacts_group_name` (`group_id`, `name`),
  KEY `idx_contacts_phone` (`phone`),
  CONSTRAINT `fk_contacts_group`
    FOREIGN KEY (`group_id`) REFERENCES `ati_contact_groups` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ati_sms_logs` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `group_id` INT UNSIGNED NULL DEFAULT NULL,
  `recipient_name` VARCHAR(120) NOT NULL DEFAULT '',
  `recipient_phone` VARCHAR(20) NOT NULL DEFAULT '',
  `group_name` VARCHAR(80) NOT NULL DEFAULT '',
  `message` TEXT NOT NULL,
  `status` ENUM('sent', 'failed') NOT NULL,
  `provider_id` VARCHAR(64) NOT NULL DEFAULT '',
  `error_message` VARCHAR(255) NOT NULL DEFAULT '',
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ati_activity_logs` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NULL DEFAULT NULL,
  `username` VARCHAR(64) NOT NULL DEFAULT '',
  `full_name` VARCHAR(120) NOT NULL DEFAULT '',
  `action` VARCHAR(40) NOT NULL,
  `entity_type` VARCHAR(30) NOT NULL DEFAULT '',
  `entity_id` INT UNSIGNED NULL DEFAULT NULL,
  `description` TEXT NOT NULL,
  `ip_address` VARCHAR(45) NOT NULL DEFAULT '',
  `user_agent_info` JSON NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_activity_logs_created_at` (`created_at`),
  KEY `idx_activity_logs_user_id` (`user_id`),
  KEY `idx_activity_logs_action` (`action`),
  CONSTRAINT `fk_activity_logs_user`
    FOREIGN KEY (`user_id`) REFERENCES `ati_users` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
