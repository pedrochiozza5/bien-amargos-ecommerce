-- BIEN AMARGOS / BIEN YERBADOS V3.0.13
-- Solo CREA tablas nuevas; no modifica productos, pedidos, fotos, reseñas ni uploads.
-- Ejecutar una sola vez en phpMyAdmin sobre la base correcta. Reejecutable de forma segura.

CREATE TABLE IF NOT EXISTS admin_notification_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  event_type VARCHAR(32) NOT NULL,
  severity ENUM('info','success','warning','critical') NOT NULL DEFAULT 'info',
  brand_id VARCHAR(24) NULL,
  target_admin_id BIGINT UNSIGNED NULL,
  title VARCHAR(190) NOT NULL,
  body VARCHAR(400) NOT NULL,
  href VARCHAR(255) NOT NULL,
  dedupe_key VARCHAR(191) NOT NULL,
  entity_type VARCHAR(32) NULL,
  entity_id BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_notification_dedupe (dedupe_key),
  KEY idx_notification_latest (created_at,id),
  KEY idx_notification_brand_type (brand_id,event_type,created_at),
  KEY idx_notification_target (target_admin_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_notification_receipts (
  admin_id BIGINT UNSIGNED NOT NULL,
  notification_id BIGINT UNSIGNED NOT NULL,
  read_at DATETIME NULL,
  archived_at DATETIME NULL,
  PRIMARY KEY (admin_id,notification_id),
  KEY idx_notification_receipt (notification_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_notification_preferences (
  admin_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  notify_orders TINYINT(1) NOT NULL DEFAULT 1,
  notify_reviews TINYINT(1) NOT NULL DEFAULT 1,
  notify_stock TINYINT(1) NOT NULL DEFAULT 1,
  notify_system TINYINT(1) NOT NULL DEFAULT 1,
  browser_toasts TINYINT(1) NOT NULL DEFAULT 1,
  push_enabled TINYINT(1) NOT NULL DEFAULT 1,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_push_subscriptions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  admin_id BIGINT UNSIGNED NOT NULL,
  endpoint_hash CHAR(64) NOT NULL,
  endpoint VARCHAR(2048) NOT NULL,
  p256dh VARCHAR(255) NOT NULL,
  auth_secret VARCHAR(255) NOT NULL,
  device_label VARCHAR(120) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_push_endpoint (endpoint_hash),
  KEY idx_push_owner (admin_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_push_deliveries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  notification_id BIGINT UNSIGNED NOT NULL,
  subscription_id BIGINT UNSIGNED NOT NULL,
  state ENUM('pending','sending','retry','sent','dead') NOT NULL DEFAULT 'pending',
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  next_attempt_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_error VARCHAR(240) NULL,
  sent_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_push_delivery (notification_id,subscription_id),
  KEY idx_push_due (state,next_attempt_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
