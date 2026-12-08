# Bien Amargos V2.1 · Product Studio

## Resumen

Esta versión es una evolución del código V2.0 Premium Mobile. No recrea ni reinicializa la tienda. La gestión de productos se organiza en cuatro pasos: información, fotografías, variantes/stock y publicación. Conserva módulos existentes y las dos marcas.

## Qué se implementó

- Editor de portada del producto con zoom, posición, arrastre táctil y modo de ajuste, reutilizando el componente de imagen usado por la tienda.
- Ajuste individual para cada foto secundaria de producto o variante; metadatos `image_zoom`, `image_position_x`, `image_position_y`, `image_fit`.
- Ordenar fotografías, elegir otra como portada y conservar la foto anterior en la galería.
- Texto alternativo editable en fotos adicionales, con persistencia de metadatos.
- Editor de variantes visual con miniatura, precio heredado o propio, stock, color, SKU, portada y galería de cada variante.
- Duplicación de variantes con SKU nuevo y elección de reutilizar o no asociaciones de fotos.
- Variante inicial elegible mediante SKU; se aplica a la ficha y a las tarjetas de catálogo.
- Selección visual previa de variante, vista de tarjeta real y galería real en el administrador.
- Nueva estructura de cuatro pasos; configuración SEO/mayorista desplazada a opciones avanzadas.
- Un listado de productos con filtros adicionales por publicados, no publicados, sin stock, variantes y destacados.
- Corrección del límite de zoom entre administrador y presentación pública a 1.8.
- Corrección de un carácter accidental antes de la etiqueta IMG en ProductImage.
- Corrección del precio base en la consulta de catálogo para que las variantes sin precio no hereden incorrectamente el mínimo de otra variante.
- API y MySQL actualizadas con migración aditiva; registros previos siguen compatibles usando defaults.

## Requisitos

Node 22+, MySQL con permisos `ALTER TABLE`, hosting Hostinger compatible y respaldo probado.

## Instalación en staging

1. Respaldar **base de datos**, directorio de imágenes persistentes (`uploads`) y versión V2 anterior. No colocar backups públicos en `public_html`.
2. Descomprimir V2.1 en un proyecto o entorno de prueba separado. Conservar el `.env` real en servidor; **no** copiar contraseñas al ZIP ni introducir secretos de desarrollo.
3. Ejecutar `npm ci` y luego `npm run build` desde la raíz.
4. Preparar la estructura MySQL ejecutando una sola vez `database/migrations/V2_1_PRODUCT_STUDIO.sql` sobre una copia de la base, o permitir que `ensureV9Schema()` la complete automáticamente al iniciar. Ambas rutas son idempotentes.
5. Iniciar con `npm start` y confirmar `/api/health`.
6. Ingresar a Admin → Productos y probar producto simple, producto con variantes, subida de imágenes, reordenamiento, modificación de encuadre, guardar/recargar y vista previa; después comprobar catálogo, ficha, carrito y WhatsApp en un iPhone/Android.
7. Sólo después de pasar estas pruebas, repetir el despliegue sobre producción respaldada.

## Base de datos

Campos nuevos de V2.1: `products.image_fit`, `products.default_variant_sku`, `product_variants.image_fit`, y en `product_images` / `product_variant_images` los campos `image_zoom`, `image_position_x`, `image_position_y`, `image_fit`. Todos tienen valores por defecto; los datos existentes no se borran. La configuración se almacena por asociación de imagen, no en el archivo original.

La migración manual es `database/migrations/V2_1_PRODUCT_STUDIO.sql`. Es segura de reejecutar por las comprobaciones en `information_schema`. No ejecutar un seed de demostración sobre la base real.

## Pruebas / estado

- `node --experimental-strip-types --test tests/*.test.ts`: 20 pruebas OK.
- Parseo de TS/TSX con TypeScript instalado globalmente: sin errores de sintaxis.
- Comprobación estática de conteo de parámetros de SQL de productos y variantes: coincide.
- **NO comprobado:** build completo Vite + tipado final, navegador interactivo, integración MySQL real y despliegue Hostinger. Las dependencias npm no estaban instaladas en este entorno.
- **NO implementado en esta iteración:** autosalvado robusto con recuperación multiusuario, biblioteca avanzada de duplicados por hash, vista de ficha entera en preview desktop y drag-and-drop para reordenar miniaturas (las flechas sí funcionan).

## Rollback

Volver al código V2.0 y restaurar la copia de la base sólo si fuera necesario. Los campos agregados en V2.1 son aditivos y no deberían exigir borrarlos para volver al código anterior. Si se publicaron productos nuevos durante la prueba, evaluar la restauración de MySQL para evitar perder pedidos; no restaurar una copia antigua de producción indiscriminadamente.

## Seguridad

No modificar imágenes de productos de prueba ni precios reales automáticamente. Revisar en panel fotos erróneas, variantes experimentales y descuentos extremos antes de publicar. Nunca subir `.env` o respaldos MySQL con datos privados al repositorio.
