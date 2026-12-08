-- Bien Amargos V3.0 — Commerce Experience
--
-- Migración ADITIVA e idempotente para MySQL/MariaDB.
-- No contiene DROP, TRUNCATE, DELETE masivo ni cambios de precios/stock.
-- Ejecutarla con: npx tsx scripts/migrate.ts
--
-- Todas las fechas de campaña se guardan como hora civil de
-- America/Argentina/Buenos_Aires (DATETIME sin conversión implícita).
-- El backend es responsable de evaluarlas contra esa misma zona horaria.

CREATE TABLE IF NOT EXISTS schema_migrations (
  id VARCHAR(120) NOT NULL PRIMARY KEY,
  checksum CHAR(64) NOT NULL,
  applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  applied_by VARCHAR(120) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS marketing_campaigns (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(190) NOT NULL,
  brand_id VARCHAR(32) NULL,
  description TEXT NULL,
  campaign_type VARCHAR(80) NOT NULL DEFAULT 'campaign',
  lifecycle VARCHAR(20) NOT NULL DEFAULT 'draft',
  starts_at DATETIME NULL,
  ends_at DATETIME NULL,
  priority INT NOT NULL DEFAULT 0,
  cta_href VARCHAR(500) NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_campaigns_live (lifecycle, starts_at, ends_at, priority),
  KEY idx_campaigns_brand (brand_id, lifecycle)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campaign_products (
  campaign_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (campaign_id, product_id),
  KEY idx_campaign_products_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campaign_categories (
  campaign_id BIGINT UNSIGNED NOT NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (campaign_id, category_id),
  KEY idx_campaign_categories_category (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS promotions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  campaign_id BIGINT UNSIGNED NULL,
  brand_id VARCHAR(32) NULL,
  name VARCHAR(190) NOT NULL,
  description TEXT NULL,
  promotion_type VARCHAR(20) NOT NULL,
  value DECIMAL(12,2) NOT NULL DEFAULT 0,
  minimum_price DECIMAL(12,2) NULL,
  priority INT NOT NULL DEFAULT 0,
  stackable TINYINT(1) NOT NULL DEFAULT 0,
  lifecycle VARCHAR(20) NOT NULL DEFAULT 'draft',
  starts_at DATETIME NULL,
  ends_at DATETIME NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_promotions_live (lifecycle, starts_at, ends_at, priority),
  KEY idx_promotions_brand (brand_id, lifecycle),
  KEY idx_promotions_campaign (campaign_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS promotion_products (
  promotion_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (promotion_id, product_id),
  KEY idx_promotion_products_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS promotion_variants (
  promotion_id BIGINT UNSIGNED NOT NULL,
  variant_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (promotion_id, variant_id),
  KEY idx_promotion_variants_variant (variant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS promotion_categories (
  promotion_id BIGINT UNSIGNED NOT NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (promotion_id, category_id),
  KEY idx_promotion_categories_category (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS commerce_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  event_type VARCHAR(40) NOT NULL,
  brand_id VARCHAR(32) NULL,
  campaign_id BIGINT UNSIGNED NULL,
  product_id BIGINT UNSIGNED NULL,
  occurred_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_commerce_events_type_time (event_type, occurred_at),
  KEY idx_commerce_events_campaign_time (campaign_id, occurred_at),
  KEY idx_commerce_events_product_time (product_id, occurred_at),
  KEY idx_commerce_events_brand_time (brand_id, occurred_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Banner scheduling / relationship. Dynamic DDL keeps compatibility with
-- MySQL and MariaDB versions that do not support ADD COLUMN IF NOT EXISTS.
SET @ba30_schema = DATABASE();

SELECT IF(COUNT(*)=0, 'ALTER TABLE `home_banners` ADD COLUMN `campaign_id` BIGINT UNSIGNED NULL AFTER `brand_id`', 'SELECT 1') INTO @ba30_sql
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba30_schema AND TABLE_NAME='home_banners' AND COLUMN_NAME='campaign_id';
PREPARE ba30_stmt FROM @ba30_sql;
EXECUTE ba30_stmt;
DEALLOCATE PREPARE ba30_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `home_banners` ADD COLUMN `starts_at` DATETIME NULL AFTER `active`', 'SELECT 1') INTO @ba30_sql
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba30_schema AND TABLE_NAME='home_banners' AND COLUMN_NAME='starts_at';
PREPARE ba30_stmt FROM @ba30_sql;
EXECUTE ba30_stmt;
DEALLOCATE PREPARE ba30_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `home_banners` ADD COLUMN `ends_at` DATETIME NULL AFTER `starts_at`', 'SELECT 1') INTO @ba30_sql
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba30_schema AND TABLE_NAME='home_banners' AND COLUMN_NAME='ends_at';
PREPARE ba30_stmt FROM @ba30_sql;
EXECUTE ba30_stmt;
DEALLOCATE PREPARE ba30_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `home_banners` ADD COLUMN `publication_state` VARCHAR(20) NOT NULL DEFAULT ''published'' AFTER `active`', 'SELECT 1') INTO @ba30_sql
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba30_schema AND TABLE_NAME='home_banners' AND COLUMN_NAME='publication_state';
PREPARE ba30_stmt FROM @ba30_sql;
EXECUTE ba30_stmt;
DEALLOCATE PREPARE ba30_stmt;

-- Immutable price context for a reservation. Existing rows remain untouched.
SELECT IF(COUNT(*)=0, 'ALTER TABLE `order_items` ADD COLUMN `promotion_id` BIGINT UNSIGNED NULL AFTER `variant_id`', 'SELECT 1') INTO @ba30_sql
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba30_schema AND TABLE_NAME='order_items' AND COLUMN_NAME='promotion_id';
PREPARE ba30_stmt FROM @ba30_sql;
EXECUTE ba30_stmt;
DEALLOCATE PREPARE ba30_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `order_items` ADD COLUMN `promotion_snapshot` JSON NULL AFTER `promotion_id`', 'SELECT 1') INTO @ba30_sql
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba30_schema AND TABLE_NAME='order_items' AND COLUMN_NAME='promotion_snapshot';
PREPARE ba30_stmt FROM @ba30_sql;
EXECUTE ba30_stmt;
DEALLOCATE PREPARE ba30_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `order_items` ADD COLUMN `base_unit_price` DECIMAL(12,2) NULL AFTER `unit_price`', 'SELECT 1') INTO @ba30_sql
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba30_schema AND TABLE_NAME='order_items' AND COLUMN_NAME='base_unit_price';
PREPARE ba30_stmt FROM @ba30_sql;
EXECUTE ba30_stmt;
DEALLOCATE PREPARE ba30_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `order_items` ADD COLUMN `promotion_name` VARCHAR(190) NULL AFTER `promotion_id`', 'SELECT 1') INTO @ba30_sql
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba30_schema AND TABLE_NAME='order_items' AND COLUMN_NAME='promotion_name';
PREPARE ba30_stmt FROM @ba30_sql;
EXECUTE ba30_stmt;
DEALLOCATE PREPARE ba30_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `order_items` ADD COLUMN `discount_amount` DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER `base_unit_price`', 'SELECT 1') INTO @ba30_sql
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba30_schema AND TABLE_NAME='order_items' AND COLUMN_NAME='discount_amount';
PREPARE ba30_stmt FROM @ba30_sql;
EXECUTE ba30_stmt;
DEALLOCATE PREPARE ba30_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `orders` ADD COLUMN `discount_total` DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER `subtotal`', 'SELECT 1') INTO @ba30_sql
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba30_schema AND TABLE_NAME='orders' AND COLUMN_NAME='discount_total';
PREPARE ba30_stmt FROM @ba30_sql;
EXECUTE ba30_stmt;
DEALLOCATE PREPARE ba30_stmt;

-- Content hash supports deduplication without changing any stored file.
-- A UNIQUE index accepts repeated NULLs, so legacy assets remain untouched.
SELECT IF(COUNT(*)=0, 'ALTER TABLE `media_assets` ADD COLUMN `sha256` CHAR(64) NULL AFTER `size_bytes`', 'SELECT 1') INTO @ba30_sql
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba30_schema AND TABLE_NAME='media_assets' AND COLUMN_NAME='sha256';
PREPARE ba30_stmt FROM @ba30_sql;
EXECUTE ba30_stmt;
DEALLOCATE PREPARE ba30_stmt;

-- Add only missing indexes; names are intentionally stable for operational checks.
SELECT IF(COUNT(*)=0, 'ALTER TABLE `home_banners` ADD INDEX `idx_home_banners_schedule` (`active`,`starts_at`,`ends_at`,`campaign_id`,`sort_order`)', 'SELECT 1') INTO @ba30_sql
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA=@ba30_schema AND TABLE_NAME='home_banners' AND INDEX_NAME='idx_home_banners_schedule';
PREPARE ba30_stmt FROM @ba30_sql;
EXECUTE ba30_stmt;
DEALLOCATE PREPARE ba30_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `order_items` ADD INDEX `idx_order_items_promotion` (`promotion_id`)', 'SELECT 1') INTO @ba30_sql
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA=@ba30_schema AND TABLE_NAME='order_items' AND INDEX_NAME='idx_order_items_promotion';
PREPARE ba30_stmt FROM @ba30_sql;
EXECUTE ba30_stmt;
DEALLOCATE PREPARE ba30_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `media_assets` ADD UNIQUE INDEX `uniq_media_sha256` (`sha256`)', 'SELECT 1') INTO @ba30_sql
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA=@ba30_schema AND TABLE_NAME='media_assets' AND INDEX_NAME='uniq_media_sha256';
PREPARE ba30_stmt FROM @ba30_sql;
EXECUTE ba30_stmt;
DEALLOCATE PREPARE ba30_stmt;
