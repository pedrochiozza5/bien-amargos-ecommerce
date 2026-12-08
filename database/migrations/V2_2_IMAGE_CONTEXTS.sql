-- Bien Amargos V2.2 · Product Studio Pro
-- Aditiva e idempotente. Respaldar MySQL y uploads; NO borra ni recorta fotografías.
SET @ba22_schema = DATABASE();
SELECT IF(COUNT(*)=0, 'ALTER TABLE `products` ADD COLUMN `image_contexts` TEXT NULL', 'SELECT 1') INTO @ba22_sql
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba22_schema AND TABLE_NAME='products' AND COLUMN_NAME='image_contexts';
PREPARE ba22_stmt FROM @ba22_sql;
EXECUTE ba22_stmt;
DEALLOCATE PREPARE ba22_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `product_variants` ADD COLUMN `image_contexts` TEXT NULL', 'SELECT 1') INTO @ba22_sql
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba22_schema AND TABLE_NAME='product_variants' AND COLUMN_NAME='image_contexts';
PREPARE ba22_stmt FROM @ba22_sql;
EXECUTE ba22_stmt;
DEALLOCATE PREPARE ba22_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `product_images` ADD COLUMN `image_contexts` TEXT NULL', 'SELECT 1') INTO @ba22_sql
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba22_schema AND TABLE_NAME='product_images' AND COLUMN_NAME='image_contexts';
PREPARE ba22_stmt FROM @ba22_sql;
EXECUTE ba22_stmt;
DEALLOCATE PREPARE ba22_stmt;

SELECT IF(COUNT(*)=0, 'ALTER TABLE `product_variant_images` ADD COLUMN `image_contexts` TEXT NULL', 'SELECT 1') INTO @ba22_sql
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba22_schema AND TABLE_NAME='product_variant_images' AND COLUMN_NAME='image_contexts';
PREPARE ba22_stmt FROM @ba22_sql;
EXECUTE ba22_stmt;
DEALLOCATE PREPARE ba22_stmt;

