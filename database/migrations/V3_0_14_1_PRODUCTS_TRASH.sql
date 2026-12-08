-- BIEN AMARGOS / BIEN YERBADOS V3.0.14.1
-- Papelera reversible para productos; apto para phpMyAdmin.
-- SOLO AGREGA DOS COLUMNAS. NO BORRA PRODUCTOS, PEDIDOS, IMÁGENES NI STOCK.
-- Idempotente en MySQL 8 / MariaDB: ejecutar otra vez no duplica las columnas.

SET @ba3141_db=DATABASE();

SELECT IF(COUNT(*)=0,
  'ALTER TABLE `products` ADD COLUMN `deleted_at` DATETIME NULL DEFAULT NULL',
  'SELECT 1') INTO @ba3141_stmt
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba3141_db AND TABLE_NAME='products' AND COLUMN_NAME='deleted_at';
PREPARE ba3141_exec FROM @ba3141_stmt;
EXECUTE ba3141_exec;
DEALLOCATE PREPARE ba3141_exec;

SELECT IF(COUNT(*)=0,
  'ALTER TABLE `products` ADD COLUMN `deleted_was_active` TINYINT(1) NULL DEFAULT NULL',
  'SELECT 1') INTO @ba3141_stmt
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba3141_db AND TABLE_NAME='products' AND COLUMN_NAME='deleted_was_active';
PREPARE ba3141_exec FROM @ba3141_stmt;
EXECUTE ba3141_exec;
DEALLOCATE PREPARE ba3141_exec;

SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA=@ba3141_db AND TABLE_NAME='products'
  AND COLUMN_NAME IN ('deleted_at','deleted_was_active')
ORDER BY COLUMN_NAME;
