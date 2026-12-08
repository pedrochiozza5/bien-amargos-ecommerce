-- V3.0.14 — Solo añade configuraciones por dispositivo. Requiere V3.0.13.
-- No altera ni borra pedidos, productos, fotos, usuarios o notificaciones existentes.
-- Las suscripciones existentes siguen activadas y con todos los tipos de aviso.
CREATE TABLE IF NOT EXISTS admin_push_device_settings (
  subscription_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  notify_orders TINYINT(1) NOT NULL DEFAULT 1,
  notify_reviews TINYINT(1) NOT NULL DEFAULT 1,
  notify_stock TINYINT(1) NOT NULL DEFAULT 1,
  notify_system TINYINT(1) NOT NULL DEFAULT 1,
  quiet_start CHAR(5) NULL,
  quiet_end CHAR(5) NULL,
  time_zone VARCHAR(64) NOT NULL DEFAULT 'America/Argentina/Buenos_Aires',
  activated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_push_device_enabled (enabled)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
