-- Additive, manual, staging-only foundation. No seller is enabled by default.
-- No changes to the existing orders/products tables or stock.
CREATE TABLE IF NOT EXISTS payment_sellers (
  seller_key VARCHAR(32) NOT NULL PRIMARY KEY,
  display_name VARCHAR(160) NOT NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 0,
  test_collector_id VARCHAR(32) NULL,
  live_collector_id VARCHAR(32) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_product_sellers (
  product_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  seller_key VARCHAR(32) NOT NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_payment_product_seller (seller_key),
  CONSTRAINT fk_payment_product_seller FOREIGN KEY (seller_key) REFERENCES payment_sellers(seller_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_attempts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT UNSIGNED NOT NULL,
  seller_key VARCHAR(32) NOT NULL,
  external_reference VARCHAR(100) NOT NULL UNIQUE,
  request_key VARCHAR(100) NOT NULL UNIQUE,
  mode ENUM('test','live') NOT NULL DEFAULT 'test',
  collector_id VARCHAR(32) NOT NULL,
  expected_amount DECIMAL(12,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'ARS',
  preference_id VARCHAR(120) NULL,
  status ENUM('created','pending','approved','rejected','cancelled','refunded','charged_back','manual_review') NOT NULL DEFAULT 'created',
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_payment_attempt_order (order_id),
  CONSTRAINT fk_payment_attempt_order FOREIGN KEY (order_id) REFERENCES orders(id),
  CONSTRAINT fk_payment_attempt_seller FOREIGN KEY (seller_key) REFERENCES payment_sellers(seller_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Multiple provider payment IDs can be associated with one preference;
-- do not overwrite earlier payments when a duplicate payment arrives.
CREATE TABLE IF NOT EXISTS payment_provider_records (
  mode ENUM('test','live') NOT NULL,
  provider_payment_id VARCHAR(64) NOT NULL,
  attempt_id BIGINT UNSIGNED NOT NULL,
  provider_status VARCHAR(40) NOT NULL,
  provider_updated_at DATETIME(3) NULL,
  amount DECIMAL(12,2) NOT NULL,
  fee_amount DECIMAL(12,2) NULL,
  net_amount DECIMAL(12,2) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (mode, provider_payment_id),
  KEY idx_payment_provider_attempt (attempt_id),
  CONSTRAINT fk_payment_provider_attempt FOREIGN KEY (attempt_id) REFERENCES payment_attempts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
