# Bien Amargos / Bien Yerbados — V4.1 Motor SEO unificado

**Estado:** código preparado para staging; **NO desplegado**. Base: V3.0.14.1; Node.js >=22, React/Vite/Fastify/MySQL.

## Cambios reales incluidos

1. `server/routes/catalog.ts`: reutilización de `loadPublicProductBySlug` tanto en `/api/products/:slug` como en `server/seo.ts`. La carga de promociones y variantes de Marketing Studio queda en la única ruta comercial existente; **no** se duplicó el algoritmo de descuentos.
2. `server/lib/seoPresentation.ts` (nuevo, puro y compartido): presentación de oferta con `effectivePrice`, min de variantes disponibles, disponibilidad, JSON-LD Product/ProductGroup/Brand/Offer; metadatos de páginas estáticas y categorías. No incluye seller, reseñas, políticas, costos ni estrellas inventados.
3. `server/seo.ts`: HTML inicial de producto con precio ARS y disponibilidad provenientes de la API, BreadcrumbList y JSON-LD de la misma fuente; marca correcta. Categoría inexistente pasa a HTTP 404/noindex. Facetas de búsqueda evitan indexación duplicada. Robots y sitemap existentes conservados.
4. `server/seoFallback.ts`: `initialProductMarkup` con contenido semántico e imágenes HTTPS. Se escapan todos los valores interpolados.
5. `src/lib/seoHead.ts` (nuevo): única función del cliente que actualiza metadatos del SPA.
6. `src/components/storefront/RouteTitle.tsx`: metadatos de categorías cargados desde `/api/categories`, incluidos títulos y noindex, reutilizando `catalogPageSeo`. La metadata correcta del servidor no se sobrescribe mientras carga la categoría.
7. `src/lib/useProductSeo.ts`: usa el mismo serializador puro que Fastify; se eliminó el código SEO de precios duplicado y el vendedor BA fijo para BY. Las URLs de producto inválidas reciben noindex en cliente al reportar error.
8. `src/pages/store/WorldMapPage.tsx`: elimina la segunda escritura de títulos/metadatos.
9. `src/pages/store/CatalogPage.tsx`: H1 de categoría correcto (sin cambiar tarjetas ni compras); muestra categoría no encontrada si aplica.
10. `src/pages/store/ProductPage.tsx`: indica error/noindex a SEO en navegación SPA.
11. `server/index.ts`: HTML de producto con TTL de 20 segundos, consistente con API para reducir desfases durante promociones; redirecciones PHP antiguas sin cambio.
12. Test de 9 escenarios nuevos (`tests/seoV41Presentation.test.ts`), además de la suite SEO original.

## Decisiones conservadoras

- **Sin cambios SQL ni migraciones.** No se ejecuta `db:init`, `db:seed` ni escritura masiva de registros.
- No se modifican precios, reglas de promociones, checkout, WhatsApp, inventario, fotografías, VAPID, historial, usuarios ni reseñas.
- **Sin datos falsos:** si la cuenta no valida vendedor legal, política de devolución o envíos, no se publica ese marcado.
- No se cambió el acceso de GPTBot/OAI-SearchBot/Googlebot/Bingbot; requiere definición del propietario.
- No se publicó contenido editorial AEO porque exige entrevista y aprobación de responsables de ambas marcas.
- No hay índices GA4, GSC, CrUX ni clicks actuales verificables; no generar una puntuación ficticia.

## Riesgos y verificaciones en staging

- La lógica de precios HTML ahora carga la consulta de producto enriquecida completa; revisar TTFB/picos y confirmar promociones programadas reales.
- Confimar paridad de producto simple, múltiples variantes, sin stock, promo + variante, entrada/salida de campañas y caché HTML; los test unitarios no sustituyen datos MySQL.
- Probar páginas producto, catálogo, categorías, redirecciones, 404, reseñas, administración, pedidos, favoritos y push.
- Ejecutar `npm ci`, `npm run typecheck:web`, `npm run build`, `npm test`, `npm run test:seo`, `npm run test:e2e` con Node 22 y dependencias en staging; no hay acceso MySQL acá.
- Validar el JSON-LD de URLs reales con Rich Results Test y Schema Markup Validator. La elegibilidad para rich result no garantiza visualización.
- Comparar HTML sin JS (`curl`) y DOM renderizado con JS en Chrome/Safari. En esta entrega solo se validó el HTML de las funciones puras.
- Verificar Google Search Console, sitemap, PageSpeed/CrUX y logs reales del sitio.

## Rutas que deben comprobarse

`/`, `/yerbados`, `/catalogo`, `/catalogo?brand=enyerbados`, `/catalogo?category=slug`, `/catalogo?q=consulta`, `/producto/slug`, `/producto/inexistente`, `/catalogo?category=inexistente`, `/admin`, `/checkout`, `/resenas`, `/sitemap.xml`, `/robots.txt`, `/catalogo.php`, `/producto.php?slug=slug`.

## Referencias

- https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics
- https://developers.google.com/search/docs/appearance/structured-data/product
- https://developers.google.com/search/docs/appearance/structured-data/product-variants
- https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
