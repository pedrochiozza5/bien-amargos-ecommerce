-- V3.0.5: reseñas de la comunidad. Ejecutar en la base existente.
-- Aditivo e idempotente. No crea testimonios ni modifica otras tablas.
CREATE TABLE IF NOT EXISTS community_reviews (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  author VARCHAR(120) NOT NULL,
  location VARCHAR(160) NOT NULL DEFAULT '',
  quote TEXT NOT NULL,
  rating TINYINT UNSIGNED NOT NULL DEFAULT 5,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  active TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_reviews_public (active, sort_order, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ejecutar una vez en la base existente. Reejecutable; no borra datos.
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='community_reviews' AND COLUMN_NAME='product_id')=0, 'ALTER TABLE community_reviews ADD COLUMN product_id BIGINT UNSIGNED NULL', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='community_reviews' AND COLUMN_NAME='product_name')=0, 'ALTER TABLE community_reviews ADD COLUMN product_name VARCHAR(190) NULL', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='community_reviews' AND COLUMN_NAME='variant_id')=0, 'ALTER TABLE community_reviews ADD COLUMN variant_id BIGINT UNSIGNED NULL', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='community_reviews' AND COLUMN_NAME='variant_name')=0, 'ALTER TABLE community_reviews ADD COLUMN variant_name VARCHAR(220) NULL', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='community_reviews' AND COLUMN_NAME='order_id')=0, 'ALTER TABLE community_reviews ADD COLUMN order_id BIGINT UNSIGNED NULL', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='community_reviews' AND COLUMN_NAME='review_key')=0, 'ALTER TABLE community_reviews ADD COLUMN review_key VARCHAR(100) NULL', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='community_reviews' AND COLUMN_NAME='status')=0, 'ALTER TABLE community_reviews ADD COLUMN status VARCHAR(16) NULL DEFAULT NULL', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='community_reviews' AND COLUMN_NAME='source')=0, 'ALTER TABLE community_reviews ADD COLUMN source VARCHAR(16) NOT NULL DEFAULT ''legacy''', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='community_reviews' AND COLUMN_NAME='published_at')=0, 'ALTER TABLE community_reviews ADD COLUMN published_at TIMESTAMP NULL DEFAULT NULL', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='community_reviews' AND COLUMN_NAME='submission_hash')=0, 'ALTER TABLE community_reviews ADD COLUMN submission_hash CHAR(64) NULL', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
UPDATE community_reviews SET status=IF(active=1,'published','hidden') WHERE status IS NULL;
ALTER TABLE community_reviews MODIFY COLUMN status VARCHAR(16) NOT NULL DEFAULT 'pending';
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='community_reviews' AND INDEX_NAME='uq_review_order_scope')=0, 'ALTER TABLE community_reviews ADD UNIQUE INDEX uq_review_order_scope (order_id,review_key)', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='community_reviews' AND INDEX_NAME='idx_review_status')=0, 'ALTER TABLE community_reviews ADD INDEX idx_review_status (status,active,sort_order,id)', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='community_reviews' AND INDEX_NAME='uq_review_submission')=0, 'ALTER TABLE community_reviews ADD UNIQUE INDEX uq_review_submission (submission_hash)', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
CREATE TABLE IF NOT EXISTS review_invitations (
 token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
 order_id BIGINT UNSIGNED NOT NULL,
 purpose ENUM('checkout','delivery') NOT NULL,
 expires_at DATETIME NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 KEY idx_review_invitation_order (order_id), KEY idx_review_invitation_expiry (expires_at),
 CONSTRAINT fk_review_invitation_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
