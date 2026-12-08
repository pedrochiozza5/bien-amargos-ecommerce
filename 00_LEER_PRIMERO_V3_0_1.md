# Bien Amargos V3.0.1 — Correcciones visuales + SQL V3

## Qué cambió

1. El color de descuentos en las tarjetas del catálogo, los detalles de producto y el texto de ahorro pasó a rojo intenso (`#C1121F`). Los precios y el cálculo del descuento **no cambian**.
2. El titular de Materos por el Mundo termina `DISTANCIA.` en lugar de `DISTANCIA,`.
3. La sección «¿Quiénes somos?» de **Bien Yerbados** muestra la misma foto de Seba y Jere que ya usa Bien Amargos, con el texto «Jere» en lugar de «Jeremías».
4. En **Bien Amargos**, la foto queda a la izquierda y el texto completo «¿Quiénes somos?» a la derecha en escritorio; en móviles se apilan naturalmente.
5. Se conserva el resto de la V3.0 Compatibility V2 original, sin reemplazar imágenes de productos ni datos de MySQL.

## Qué ZIP subir

Este paquete es el **código fuente completo**, sin `node_modules`, secretos ni carpeta `uploads`. Seguí el flujo habitual de despliegue Hostinger (Node 22):

```bash
npm ci
npm run build
```

Reiniciá la app en Hostinger y comprobá el catálogo de Bien Amargos, Bien Yerbados, Materos por el Mundo y la ficha de un producto en oferta.

No borres carpetas persistentes de subidas ni ejecutes `db:init` o `db:seed` en producción.

## SQL V3.0 para phpMyAdmin

Archivo independiente: `V3_0_TABLAS_NUEVAS_PARA_PHPMYADMIN.sql` (también está la misma migración en `database/migrations/V3_0_COMMERCE_EXPERIENCE.sql`).

- **Hacé backup de la base** antes de la primera ejecución.
- En phpMyAdmin elegí la **base actual de la tienda** y usá «Importar» para ejecutar el SQL completo.
- La migración crea tablas nuevas y agrega algunas columnas a tablas existentes; es aditiva e intenta ser idempotente.
- Si la ejecutás manualmente, `schema_migrations` se crea si no existe, pero no se registra la aplicación hasta que corra `npm run db:migrate` desde el mismo proyecto. Ese ejecutor puede reconocer la estructura e insertar el registro cuando corresponda.
- **Si ya ejecutaste la migración V3 en esa base, no hace falta volver a cargar el SQL.**

Tablas nuevas: `schema_migrations`, `marketing_campaigns`, `campaign_products`, `campaign_categories`, `promotions`, `promotion_products`, `promotion_variants`, `promotion_categories`, `commerce_events`.

En tablas existentes agrega campos para programación de `home_banners`, detalles de promociones en `orders`/`order_items`, y checksum de imágenes en `media_assets`.

Estos cambios visuales de V3.0.1 **no necesitan migración adicional**; el SQL adjunto corresponde al esquema inicial de V3.0 que solicitaste.

## Límites de verificación

La compatibilidad V2→V3 y la migración ya venían en el proyecto adjunto. Se revisaron los cambios visuales de esta entrega, pero una comprobación contra el MySQL real de Hostinger requiere acceso a esa base. No se modificaron configuraciones, claves ni recursos persistentes.
