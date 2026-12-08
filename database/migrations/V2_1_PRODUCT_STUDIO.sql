-- Bien Amargos Product Studio V2.1
-- Migración aditiva e idempotente para MySQL 8 / phpMyAdmin.
-- Respaldo obligatorio antes de ejecutar. No elimina ni modifica filas existentes.
-- Se aplica también automáticamente al iniciar la API mediante ensureV9Schema().

SET @schema_name = DATABASE();
SELECT IF(COUNT(*)=0, 'ALTER TABLE `products` ADD COLUMN `image_fit` VARCHAR(12) NOT NULL DEFAULT ''auto''', 'SELECT 1') INTO @studio_ddl
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='products' AND COLUMN_NAME='image_fit';
PREPARE studio_stmt FROM @studio_ddl;
EXECUTE studio_stmt;
DEALLOCATE PREPARE studio_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `products` ADD COLUMN `default_variant_sku` VARCHAR(120) NULL', 'SELECT 1') INTO @studio_ddl
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='products' AND COLUMN_NAME='default_variant_sku';
PREPARE studio_stmt FROM @studio_ddl;
EXECUTE studio_stmt;
DEALLOCATE PREPARE studio_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `product_variants` ADD COLUMN `image_fit` VARCHAR(12) NOT NULL DEFAULT ''auto''', 'SELECT 1') INTO @studio_ddl
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='product_variants' AND COLUMN_NAME='image_fit';
PREPARE studio_stmt FROM @studio_ddl;
EXECUTE studio_stmt;
DEALLOCATE PREPARE studio_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `product_images` ADD COLUMN `image_zoom` DECIMAL(4,2) NOT NULL DEFAULT 1.00', 'SELECT 1') INTO @studio_ddl
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='product_images' AND COLUMN_NAME='image_zoom';
PREPARE studio_stmt FROM @studio_ddl;
EXECUTE studio_stmt;
DEALLOCATE PREPARE studio_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `product_images` ADD COLUMN `image_position_x` TINYINT UNSIGNED NOT NULL DEFAULT 50', 'SELECT 1') INTO @studio_ddl
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='product_images' AND COLUMN_NAME='image_position_x';
PREPARE studio_stmt FROM @studio_ddl;
EXECUTE studio_stmt;
DEALLOCATE PREPARE studio_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `product_images` ADD COLUMN `image_position_y` TINYINT UNSIGNED NOT NULL DEFAULT 50', 'SELECT 1') INTO @studio_ddl
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='product_images' AND COLUMN_NAME='image_position_y';
PREPARE studio_stmt FROM @studio_ddl;
EXECUTE studio_stmt;
DEALLOCATE PREPARE studio_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `product_images` ADD COLUMN `image_fit` VARCHAR(12) NOT NULL DEFAULT ''auto''', 'SELECT 1') INTO @studio_ddl
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='product_images' AND COLUMN_NAME='image_fit';
PREPARE studio_stmt FROM @studio_ddl;
EXECUTE studio_stmt;
DEALLOCATE PREPARE studio_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `product_variant_images` ADD COLUMN `image_zoom` DECIMAL(4,2) NOT NULL DEFAULT 1.00', 'SELECT 1') INTO @studio_ddl
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='product_variant_images' AND COLUMN_NAME='image_zoom';
PREPARE studio_stmt FROM @studio_ddl;
EXECUTE studio_stmt;
DEALLOCATE PREPARE studio_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `product_variant_images` ADD COLUMN `image_position_x` TINYINT UNSIGNED NOT NULL DEFAULT 50', 'SELECT 1') INTO @studio_ddl
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='product_variant_images' AND COLUMN_NAME='image_position_x';
PREPARE studio_stmt FROM @studio_ddl;
EXECUTE studio_stmt;
DEALLOCATE PREPARE studio_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `product_variant_images` ADD COLUMN `image_position_y` TINYINT UNSIGNED NOT NULL DEFAULT 50', 'SELECT 1') INTO @studio_ddl
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='product_variant_images' AND COLUMN_NAME='image_position_y';
PREPARE studio_stmt FROM @studio_ddl;
EXECUTE studio_stmt;
DEALLOCATE PREPARE studio_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `product_variant_images` ADD COLUMN `image_fit` VARCHAR(12) NOT NULL DEFAULT ''auto''', 'SELECT 1') INTO @studio_ddl
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='product_variant_images' AND COLUMN_NAME='image_fit';
PREPARE studio_stmt FROM @studio_ddl;
EXECUTE studio_stmt;
DEALLOCATE PREPARE studio_stmt;

-- Verificación no destructiva:
SELECT TABLE_NAME,COLUMN_NAME,COLUMN_TYPE FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=DATABASE() AND (
  (TABLE_NAME='products' AND COLUMN_NAME IN ('image_fit','default_variant_sku')) OR
  (TABLE_NAME='product_variants' AND COLUMN_NAME='image_fit') OR
  (TABLE_NAME IN ('product_images','product_variant_images') AND COLUMN_NAME IN ('image_zoom','image_position_x','image_position_y','image_fit'))
) ORDER BY TABLE_NAME,COLUMN_NAME;
