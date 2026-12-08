# Migración no destructiva: V2.4.3 → V3.0

Esta guía está diseñada para Hostinger con Node.js 22, MySQL/MariaDB y uploads persistentes. No sustituye un backup verificable de la base y de los archivos.

## Si V3 ya está publicada y la migración aún no corrió

El artefacto de compatibilidad mantiene el storefront V2 operativo mientras se agenda la migración: catálogo, banners históricos, carrito, stock y checkout se sirven sin campañas ni descuentos V3. No requiere levantar MySQL en una computadora local para recuperar el sitio; la aplicación desplegada usa las variables `DB_*` de Hostinger. Las funciones de Marketing Studio, analítica comercial y media SHA-256 permanecen pendientes hasta completar esta guía. Consultá [00_LEER_PRIMERO_COMPATIBILIDAD_V2.md](./00_LEER_PRIMERO_COMPATIBILIDAD_V2.md) para el procedimiento de publicación rápida.

## Qué cambia en datos

`database/migrations/V3_0_COMMERCE_EXPERIENCE.sql` solo agrega:

- campañas, relaciones de productos/categorías, promociones y su elegibilidad;
- eventos comerciales sin datos personales;
- programación y estado editorial para banners existentes;
- snapshots de precio/promoción en líneas de pedido y total de descuento;
- hash SHA-256 opcional de nuevos recursos multimedia;
- un ledger `schema_migrations` para identificar la versión aplicada.

No hay `DROP`, `TRUNCATE`, `DELETE`, seed, modificación de stock ni actualización masiva de precios. Las filas existentes siguen siendo válidas; los nuevos campos usan `NULL` o un default compatible.

## Antes de tocar producción

1. Anotá el release actualmente activo y conservá su ZIP fuera de Hostinger.
2. Exportá la base completa desde el panel/PhpMyAdmin de Hostinger y verificá que el archivo se pueda abrir y tenga tablas + datos. No guardes ese backup en el artefacto de V3.
3. Copiá o verificá la carpeta persistente configurada en `UPLOAD_DIR`. Si `UPLOAD_DIR` está vacío, verificá el directorio persistente que utiliza el runtime antes de cambiar el release.
4. Creá primero una aplicación o base de *staging* separada. Nunca pruebes órdenes simuladas contra stock, WhatsApp o clientes reales.
5. Confirmá que las variables de entorno están configuradas en Hostinger, no en `.env` dentro del ZIP: `NODE_ENV`, `PORT`, `DB_*`, `JWT_SECRET` (mínimo 32 caracteres), `ORDER_WHATSAPP`, `PUBLIC_URL`, `UPLOAD_DIR` y `CRON_SECRET` cuando corresponda. Dejá `AUTO_MIGRATE_SCHEMA=false`: en producción el DDL de V3 se ejecuta únicamente con el migrador versionado de esta guía.

## Secuencia de staging

Desde la raíz de la copia desplegada, con Node 22:

```bash
npm ci
npx --no-install tsx scripts/preflight.ts --db
npm run build
npm test
npx --no-install tsx scripts/migrate.ts --dry-run
npx --no-install tsx scripts/migrate.ts
npx --no-install tsx scripts/migrate.ts --verify
```

`migrate.ts` toma un bloqueo de MySQL durante 60 segundos y registra checksum + fecha en `schema_migrations`. Si el proceso cae durante un `ALTER`, **no** marques manualmente la migración como terminada: repetí el comando. La SQL es idempotente y el script solo registra el ledger después de verificar tablas y columnas.

Después, reiniciá la app y ejecutá el checklist de [V3_0_QA.md](./V3_0_QA.md). Solo cuando staging sea satisfactorio, repetí exactamente la secuencia en producción tras obtener un backup nuevo.

## Migración de banners y campañas existentes

- Cada banner histórico conserva `active`, orden, imágenes, CTA y marca.
- Los banners existentes quedan con estado de publicación compatible y sin fechas, por lo que se siguen mostrando como antes mientras estén activos.
- Crear una campaña o promoción no altera un producto, categoría, banner ni pedido existente.
- Para empezar a usar una campaña programada, creala en borrador, cargá imágenes/copy, usá la vista previa, verificá zona `America/Argentina/Buenos_Aires`, y recién después publicala.

## Rollback seguro

El rollback de aplicación es compatible con la base V3 porque la migración solo añade campos/tablas. Para volver a un release anterior:

1. Pausá nuevas modificaciones administrativas y anotá la hora del incidente.
2. Restaurá el ZIP/release anterior y reiniciá la aplicación.
3. Conservá las tablas/campos V3; no los borres como parte del rollback normal.
4. Verificá catálogo, imágenes, pedido de prueba, stock y `/api/health`.
5. Restaurá la base desde el backup **solo** si hubo una modificación de negocio posterior que realmente deba revertirse y el responsable de datos lo aprueba. Restaurar un dump puede descartar pedidos, cambios de stock o contenido creados después del backup.
6. Nunca restaures el backup encima de producción sin detener antes las escrituras y sin confirmar el alcance con el responsable.

## Recuperación ante una migración fallida

- Conservá el mensaje exacto de MySQL y no ejecutes `db:seed`, `setup:demo`, `DROP` ni `TRUNCATE` como “arreglo”.
- Ejecutá `npx --no-install tsx scripts/preflight.ts --db` y revisá que las tablas base estén presentes.
- Corregí permisos/espacio/versión de MySQL si es necesario.
- Reintentá `npx --no-install tsx scripts/migrate.ts`; las comprobaciones de `information_schema` omiten columnas e índices que ya existen.
- Si no puede resolverse sin riesgo, mantené el release anterior y restaurá solamente con el backup validado y autorización explícita.

## Tareas de Hostinger

Programá el trabajo de expiración de reservas y de campañas contra el endpoint autenticado de la aplicación con la frecuencia que permita el plan (por ejemplo, cada 5–10 minutos). El secreto debe ir en un header, nunca quedar visible en un enlace público ni en un log. La elegibilidad pública de campañas se evalúa además al consultar el storefront: una campaña vencida no queda visible por depender de que un administrador abra el panel.
