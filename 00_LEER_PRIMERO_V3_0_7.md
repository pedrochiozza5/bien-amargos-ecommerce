# Bien Amargos V3.0.7 — Customer Reviews Experience

Base: ZIP completo V3.0.6. Esta entrega es código fuente, no un build certificado de producción.

## Instalación (primero en staging)
1. Exportar MySQL desde phpMyAdmin y respaldar la versión activa, variables de entorno y almacenamiento persistente de imágenes. No ejecutar db:init ni seeds en producción.
2. En una ventana sin escrituras de reseñas de la versión anterior, importar `database/migrations/V3_0_7_REVIEWS.sql` en la base existente. Es aditiva y reejecutable. Verificar `SHOW COLUMNS FROM community_reviews;`, `SHOW INDEX FROM community_reviews;`, `SHOW TABLES LIKE 'review_invitations';` y consultar `SELECT status,active,COUNT(*) FROM community_reviews GROUP BY status,active;`. Comparar cantidad de reseñas con el respaldo. Las antiguas activas pasan a publicadas; las inactivas a ocultas (el esquema anterior no distinguía pendiente de oculta). No se inventan nombres de productos ni fechas de publicación antiguas.
3. Subir el ZIP como fuente en Hostinger Node.js 22. Conservar configuración y uploads persistentes. Ejecutar `npm ci`, `npm run typecheck:web`, `npm run test`, `npm run build`, reiniciar app con `npm start` según la configuración existente.
4. Comprobar web, reseñas y admin antes de publicar. `REVIEW_INVITATION_DAYS` es opcional: 30 días por defecto (1–90). `PUBLIC_URL` debe ser el origen público correcto.

## Flujo
- Inmediatamente después de crear un pedido se ofrece valorar la atención y la experiencia de compra. Los productos aparecen como contexto, no como reseñas de un producto que aún no se recibió. El enlace también habilita los productos si el pedido cambia a Entregado dentro de su vigencia.
- En Ronda Admin > Pedidos > Entregado > Preparar solicitud de reseña > Solicitar reseña por WhatsApp, se prepara un enlace individual. El administrador decide si envía el mensaje. No se envía automáticamente.
- Nombre público sugerido por el primer nombre del pedido. Ciudad opcional porque la tabla de pedidos no tiene columna dedicada de ciudad; no se infiere desde la dirección privada. Producto y variante se obtienen del snapshot de los artículos. Fecha de la reseña es created_at del servidor, no la fecha del pedido.
- Las nuevas reseñas siempre quedan pendientes. Admin puede moderar y ordenar, no editar texto o calificación. Sin distintivo de compra verificada.
- Tokens de 256 bits, sólo se almacena su hash; el fragmento URL no se incluye en la solicitud HTTP. Validez, estado del pedido y selección revisados en backend. Índices únicos limitan una reseña general y una por producto del mismo pedido. Si se elimina una reseña se libera su cupo anterior. La página /resenas es noindex.

## Recuperación
Si la actualización falla, volver al ZIP V3.0.6 y restaurar la configuración previa. La tabla ampliada conserva las columnas usadas en V3.0.6. No eliminar columnas/tablas nuevas para revertir. Si se usa la versión antigua durante un rollback, al volver a V3.0.7 revisar las reseñas creadas/moderadas durante ese intervalo y sincronizar active/status según las decisiones reales de moderación. Restaurar un backup completo sólo si resulta imprescindible, y sólo tras conservar cambios/pedidos posteriores al respaldo.

## QA y limitaciones
- 5 pruebas unitarias puras ejecutadas con Node 22: hash, límites vigencia, identidad del producto del pedido, estados de pedido, elegibilidad para reseñar productos.
- Transpilación sintáctica de 16 archivos TypeScript/TSX: sin diagnósticos sintácticos. No equivale a typecheck completo.
- No se pudo instalar dependencias offline (ENOTCACHED); por lo tanto no se certifica npm build, TypeScript completo, MySQL ni flujos reales de la aplicación. Pruebas Playwright ampliadas pero pendientes de correr con la aplicación montada.
- Vista visual independiente de QA con reglas de ancho del carrusel replicadas; no contiene opiniones reales ni se incluye en el código de producción. No sustituye la prueba de Safari o de toda la tienda.
- Comprobar especialmente pedido nuevo y stock; abrir WhatsApp; reseña general; pedido entregado con uno y varios productos; token inválido/vencido; duplicados simultáneos; publicación/ocultamiento; promedio; producto desactivado; iPhone/Safari; permisos de administrador; SEO/favicon.
- La lectura pública tiene fallback temporal de reseñas antiguas si falta una columna de la migración; escribir nuevas reseñas y generar invitaciones requiere completar la migración.

## Archivos principales
- server/routes/reviews.ts, server/routes/orders.ts, server/lib/reviewInvitations.ts, server/lib/reviewRules.ts, server/seo.ts
- src/components/storefront/ReviewsShowcase.tsx, RouteTitle.tsx, ScrollToTop.tsx; src/pages/store/ReviewPage.tsx y CheckoutPage.tsx; src/App.tsx, src/styles.css
- src/pages/admin/AdminReviews.tsx, AdminOrders.tsx, AdminShell.tsx
- database/schema.sql, database/migrations/V3_0_7_REVIEWS.sql, tests/reviewRules.test.ts, tests/e2e/reviews.spec.ts, package.json, package-lock.json, .env.example
