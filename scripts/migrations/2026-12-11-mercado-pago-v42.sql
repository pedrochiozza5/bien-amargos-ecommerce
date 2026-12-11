-- V4.2 / Mercado Pago: schema preparado, NO ejecutar automaticamente.
-- Es aditivo y no altera los pedidos ni los historiales existentes.
-- Ejecutar SOLO en una base de datos de staging respaldada, luego de
-- revisar compatibilidad con la versión actual de MySQL/Hostinger.

CREATE TABLE IF NOT EXISTS payment_attempts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  brand_id VARCHAR(32) NOT NULL,
  provider VARCHAR(32) NOT NULL DEFAULT 'mercadopago',
  provider_order_id VARCHAR(128) NULL,
  external_reference VARCHAR(64) NOT NULL,
  idempotency_key VARCHAR(128) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'ARS',
  status VARCHAR(32) NOT NULL DEFAULT 'created',
  seller_user_id VARCHAR(32) NOT NULL,
  environment VARCHAR(16) NOT NULL DEFAULT 'test',
  paid_at DATETIME NULL,
  last_verified_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_payment_external_reference (external_reference),
  UNIQUE KEY uq_payment_idempotency (idempotency_key),
  UNIQUE KEY uq_payment_provider_order (provider, provider_order_id),
  KEY idx_payment_order_brand (order_id, brand_id),
  KEY idx_payment_status (status, updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_webhook_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  brand_id VARCHAR(32) NOT NULL,
  provider VARCHAR(32) NOT NULL DEFAULT 'mercadopago',
  provider_event_id VARCHAR(128) NOT NULL,
  resource_id VARCHAR(128) NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  processed_at DATETIME NULL,
  processing_status VARCHAR(24) NOT NULL DEFAULT 'received',
  last_error VARCHAR(500) NULL,
  received_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_webhook_provider_event (brand_id, provider, provider_event_id),
  KEY idx_webhook_resource (brand_id, resource_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
