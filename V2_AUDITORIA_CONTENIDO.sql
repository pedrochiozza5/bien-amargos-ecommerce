-- BIEN AMARGOS V2: auditoría de solo lectura, opcional en phpMyAdmin.
-- No cambia fotos, pedidos, clientes ni stock. Revisar el resultado en el administrador.

-- Descuentos extremos (incluye valores experimentales de variantes).
SELECT p.id, p.name AS producto, v.id AS variante_id, v.value AS variante,
       v.price AS precio, v.compare_at_price AS precio_anterior,
       ROUND((1-v.price/v.compare_at_price)*100) AS descuento_porcentaje
FROM products p JOIN product_variants v ON v.product_id=p.id
WHERE v.archived=0 AND v.active=1 AND v.compare_at_price>0
  AND v.price>=0 AND v.price < v.compare_at_price*0.20
ORDER BY descuento_porcentaje DESC;

-- Productos con descuento extremo sobre el precio base.
SELECT p.id, p.name, p.price, p.compare_at_price,
       ROUND((1-p.price/p.compare_at_price)*100) AS descuento_porcentaje
FROM products p WHERE p.compare_at_price>0 AND p.price>=0
 AND p.price < p.compare_at_price*0.20
ORDER BY descuento_porcentaje DESC;

-- Productos sin imagen principal y categorías sin imagen configurada.
SELECT id, name, sku FROM products WHERE active=1 AND (image_url IS NULL OR TRIM(image_url)='');
SELECT id, name, brand_id FROM categories WHERE active=1 AND (image_url IS NULL OR TRIM(image_url)='');

-- Variantes activas sin disponibilidad (revisar la visualización del catálogo).
SELECT p.id AS producto_id, p.name AS producto, v.id AS variante_id, v.value, v.stock_qty
FROM product_variants v JOIN products p ON p.id=v.product_id
WHERE p.active=1 AND v.active=1 AND v.archived=0 AND v.track_stock=1 AND v.stock_qty<=0;
