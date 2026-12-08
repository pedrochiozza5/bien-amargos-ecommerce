# Bien Amargos / Bien Yerbados — Auditoría V4.0

**Fecha de corte:** 8 de diciembre de 2026  
**Ámbito:** diagnóstico, sin despliegue ni escritura en producción.  
**Fuente local inspeccionada:** `BIEN_AMARGOS_V3_0_14_1_ELIMINAR_PRODUCTOS_COMPLETO.zip`, `package.json` versión `3.0.14.1`; SHA-256 en `evidence/SOURCE_INVENTORY.json`.  
**Fuentes externas:** páginas públicas del dominio consultadas el 08/12/2026, y documentación oficial de Google, OpenAI y web.dev.  
**Nota sobre Git:** el paquete distribuido **no contiene `.git`**, por lo tanto no hay historial de commits/ramas verificable. No se verificó si coincide exactamente con el último deploy de Hostinger.

## Cómo leer las conclusiones

- **C = Comprobado en código:** comportamiento demostrable en la versión del ZIP auditada; no implica confirmación en producción.
- **W = Observado externamente:** contenido o redirección observado en la consulta pública del sitio; la herramienta no permite inspeccionar todos los encabezados HTTP ni ejecutar el navegador completo.
- **H = Hipótesis/riesgo:** plausible, pero requiere contraste con datos de producción, navegador o Search Console.
- **P = Pendiente/no medido:** no hay acceso o evidencia suficiente. No equivale a un error comprobado.

## Dictamen ejecutivo

**Conservar React + Vite + Fastify + MySQL y mejorar el SEO híbrido existente.** La aplicación no parte de un cascarón totalmente vacío para los buscadores: `server/seo.ts` genera metadatos, JSON-LD, rutas y un bloque HTML semántico inicial (`server/seoFallback.ts`) antes de que React reemplace el contenido. La exposición básica es real y fue observable externamente. La reescritura total/Next.js no está justificada sin medir primero el HTML, la indexación y el rendimiento.

**Riesgo principal (C):** la capa SEO del servidor y la experiencia comercial/SEO del cliente no comparten una sola fuente de presentación de productos (promociones, precios, variantes, meta de categorías). Las discrepancias pueden provocar datos estructurados desalineados con los precios/estados vistos por compradores. **Mejora inmediata propuesta (no implementada):** consolidar una función `ProductSeoViewModel` sobre las mismas reglas públicas de promociones y stock.

**Brecha de evidencia importante (P):** no hay export de Google Search Console, CrUX ni Lighthouse ejecutado contra producción; por lo tanto **no se establece** una tasa de indexación, clics, posición orgánica, LCP/INP/CLS, conversiones SEO ni visibilidad en respuestas de IA.

## 1. Arquitectura comprobada

| Área | Estado en ZIP | Evidencia |
|---|---|---|
| Framework | React `^19.2.0`, Vite `^7.1.12`, TypeScript `^5.9.3`, Router `^7.9.4` | `package.json`; versiones declaradas, no instaladas en Hostinger |
| API/servidor | Fastify `^5.6.1`, MySQL `mysql2 ^3.15.3`; Node `>=22` | `package.json`, `server/index.ts`, `server/db.ts` |
| Entrada | `server.js` importa `dist-server/index.js` | `server.js`, `package.json` |
| Compilación | `vite build && tsc -p server/tsconfig.json` | `package.json`, `vite.config.ts` |
| HTML base | `index.html` con meta de home y `#root` vacío | `index.html` |
| HTML dinámico inicial | Fastify interpola SEO y `main` semántico para rutas públicas; no es SSR React completo | `server/index.ts:207–230`, `server/seo.ts:115–155`, `server/seoFallback.ts:9–22` |
| SEO en cliente | `RouteTitle` y `useProductSeo` actualizan `<head>` al navegar | `src/components/storefront/RouteTitle.tsx`, `src/lib/useProductSeo.ts` |
| Sitemap | `/sitemap.xml` dinámico con categorías, productos activos, fechas e imágenes | `server/seo.ts:138–154` |
| Robots | Archivo estático disponible en el proyecto | `public/robots.txt` |
| Admin | `/admin/*` con JWT/cookie y permisos; editor de productos ya ofrece `seoTitle`, `seoDescription` y slug | `src/App.tsx`, `src/pages/admin/AdminProductEditor.tsx`, `server/routes/admin.ts` |
| Historial de versiones | Sin `.git` en el paquete | Evidencia `SOURCE_INVENTORY.json` |

**Rutas públicas de interés (`src/App.tsx`):** `/`, `/yerbados`, `/catalogo` (marca, categoría, filtros, búsqueda), `/producto/:slug`, `/materos-por-el-mundo`. `/resenas` y `/checkout` son públicas funcionalmente pero llevan `noindex` en servidor. **Rutas privadas:** `/admin` y subrutas. **Alias:** `/enyerbados`, `/tienda`, `/colecciones` y antiguas `.php` cuentan con redirecciones en el manejador de Fastify (`server/index.ts:207–221`).

## 2. HTML inicial versus interfaz React

| URL de ejemplo | HTML inicial/código | Página React | Resultado |
|---|---|---|---|
| `/` | H1, texto introductorio y 4 enlaces (servidor) | Home con hero y carruseles | **W+C:** el HTML semántico básico aparece en consulta pública |
| `/catalogo` | H1, descripción y **hasta 18** enlaces a productos activos filtrados por marca/categoría | Catálogo visual, precios, filtros y tarjetas | **W+C:** consulta pública detectó enlaces a mates; oferta y precios no están en este bloque HTML |
| `/yerbados` | H1 y enlaces a catálogo de yerbas y home | Home editorial de Bien Yerbados | **W+C:** texto y enlaces iniciales observables |
| `/producto/mate-indio` | H1, descripción, imagen y enlaces de navegación | Ficha con variantes, precios, compra y galería | **W+C:** el contenido esencial aparece; **C:** el `initialMarkup` no coloca precio ni disponibilidad en texto visible inicial |
| `/resenas`, `/checkout`, `/admin/*` | `noindex` generado por servidor | Flujos funcionales | **C**, no validado con cabeceras reales |
| URL de producto inactivo | `noindex` + código previsto `404` | «Producto no encontrado» | **C**, falta contraste HTTP directo |
| URL desconocida | código previsto `404`, `noindex` | UI 404 | **C**, no se obtuvo respuesta HTTP externa verificable |

**Limitación:** se comprobó la representación HTML semántica expuesta por el sitio en una consulta pública y se inspeccionó el código de render React, **pero no se obtuvo un DOM post-JavaScript de producción con Chromium**. Tampoco se capturaron los encabezados HTTP completos. La comparación píxel a píxel / DOM inicial-final queda pendiente de un navegador con acceso real al dominio.

**Evidencia externa pública (fecha 08/12/2026):**
- https://bienamargos.com.ar/ — resumen inicial de home.
- https://bienamargos.com.ar/catalogo — lista semántica de 17 enlaces en la respuesta consultada; el límite en código es 18.
- https://bienamargos.com.ar/yerbados — home de Bien Yerbados.
- https://bienamargos.com.ar/catalogo?brand=enyerbados — enlaces iniciales de yerbas.
- https://bienamargos.com.ar/producto/mate-indio y `/producto/imperial-de-algarrobo-liso` — H1, descripción, imagen y enlaces.
- https://bienamargos.com.ar/catalogo.php — se observó redirección a `/catalogo`.

## 3. Rastreo, canonicals, sitemap, robots, HTTP

### Comprobado

- **C:** `public/robots.txt` permite `User-agent: *`, declara sitemap y no bloquea `/api/products`; prohíbe `/admin`, `/checkout`, `/api/admin/`, `/api/orders`, `/api/cron/`. Es una **configuración de código**; no equivale a una lectura externa del archivo servido.
- **C:** sitemap dinámico incluye home, marca secundaria, catálogos por marca/categoría, mapa de la comunidad y productos activos (`server/seo.ts:139–151`). La extensión de imágenes y escape XML están implementados (`seoFallback.ts:35–45`).
- **C:** canonical del producto se deriva de `/producto/:slug`, canonical de categoría incluye parámetros `brand` y `category`, excluye `q`.
- **C:** páginas `/catalogo?q=...` y favoritos se declaran `noindex` en el servidor, con canonical del catálogo correspondiente.
- **C:** productos inexistentes y rutas no reconocidas tienen respuesta `404` prevista en el servidor; rutas PHP antiguas tienen 301 previsto.
- **W:** `/catalogo.php` redirige al catálogo actual.

### Por verificar antes de marcar incidentes

- **P:** herramienta externa no pudo recuperar `https://bienamargos.com.ar/robots.txt` ni `/sitemap.xml`. **No se interpreta como HTTP 404**: podría ser una limitación de consulta. Comprobar con `curl -I`/`curl -L`, Search Console e inspección de la respuesta en el navegador.
- **P:** enlaces rotos: se comprobó por muestreo una redirección y varios productos accesibles, pero **no** se ejecutó un rastreo exhaustivo de todo el sitio ni se verificaron 100% de URLs.
- **P:** cabeceras `X-Robots-Tag`, códigos exactos de 404, caché y Location de redirecciones en producción.
- **H:** el `if(categoryInvalid)` de `/catalogo` aplica `noindex` pero no `404` (`seo.ts:87–103`); analizar estado real deseado y errores de slug.
- **H:** el conjunto de productos presentes en sitemap depende de `active=1`, pero conviene verificar también visibilidad de categorías, sincronización con promociones y la aplicación real de la migración de papelera en producción.

## 4. Datos estructurados y coherencia de productos

**C — Esquemas ya implementados:** `Organization`, `WebSite`, `Product`, `ProductGroup`, `Offer` y `BreadcrumbList` en `server/seo.ts:18–75`, inyectados como JSON-LD en `<head>` (`:129–130`). Se genera además `Product`/`ProductGroup` en el cliente (`src/lib/useProductSeo.ts`). Es una base útil, no una implementación ausente.

| Hallazgo | Evidencia | Consecuencia potencial | Prioridad |
|---|---|---|---|
| El `Offer.seller.name` es siempre «Bien Amargos», aun cuando `Brand.name` pueda ser Bien Yerbados | `server/seo.ts:24,30–32` y `src/lib/useProductSeo.ts` | Ambigüedad semántica de marca/vendedor; confirmar identidad comercial real antes de cambiar | **P1** |
| `Offer.price` sale de `p.price`/`v.price`; API de catálogo aplica `effectivePrice` y reglas de campañas | `server/seo.ts:30–50`; `server/routes/catalog.ts:16–38` | El precio JSON-LD puede diferir del visible en promociones activas | **P0/P1** |
| La ficha HTML inicial incluye título, descripción, imagen, enlaces, pero no precio/stock textuales | `seo.ts:64–65`, `seoFallback.ts:9–17` | Agentes sin JS obtienen contexto comercial incompleto | **P1** |
| Variantes `hasVariant` comparten el mismo URL sin selector; detección de atributo `variesBy` depende de texto de nombre | `seo.ts:34–45` | Identidad de variantes mejorable; revisar ejemplo de ProductGroup de Google | **P1/P2** |
| `Organization` y `WebSite` globales tienen nombre único «Bien Amargos» también en páginas de Yerbados | `seo.ts:72–86` | Hay que definir una representación de entidad madre/marcas verificable | **P1** |
| Reseñas reales existen en DB/aplicación, pero no se insertan `Review`/`AggregateRating` en SEO de producto | `seo.ts` y `useProductSeo.ts` | Oportunidad condicionada a elegibilidad y reseñas publicadas auténticas; **no** añadir sin validar | **P2** |
| `MerchantReturnPolicy` y `OfferShippingDetails` no están en JSON-LD | `seo.ts` | Solo agregarlos cuando se confirmen políticas comerciales reales; no inventar | **P2** |

**Control obligatorio antes de V4.2:** comparar en las **mismas URL**: precio visible, `effectivePrice`, stock, selección de variantes, políticas realmente publicadas y JSON-LD. Ejecutar Google Rich Results Test y Schema Markup Validator. La presencia del esquema **no garantiza** enriquecimiento.

### Riesgo de coherencia entre esquema base y migraciones (C/H)

- **C:** `database/schema.sql` sirve como esquema base, pero **no declara** algunas columnas que la capa SEO/administración consulta (`products.seo_title`, `products.seo_description`), mientras que `server/seo.ts` y `server/routes/admin.ts` sí las usan. El catálogo ya pudo exponerse externamente, de modo que esto **no prueba** una falla de la base existente: demuestra una brecha de reproducibilidad para instalaciones limpias y exige reconstruir qué migración/estado previo aportó las columnas.
- **C:** el proyecto tiene `scripts/migrate.ts` y scripts/migraciones históricos. La existencia de archivos SQL en el ZIP no demuestra que estén aplicados en Hostinger.
- **Acción:** comprobar esquema real y migraciones instaladas en staging con permisos de lectura (sin recurrir a `information_schema` si está restringido); documentar un contrato único de esquema antes de escribir nuevas migraciones.

## 5. Metadatos, contenido y SEO on-page

- **C:** producto tiene `seo_title` y `seo_description`, editables desde admin; `server/seo.ts` los utiliza con fallback. Positivo.
- **C:** categorías reciben título dinámico, pero genérico (`"{categoría} | {marca}"`) y descripción corta predefinida. No se identificó editor de SEO por categoría.
- **C:** `RouteTitle` pone siempre `Tienda | Marca` para catálogo, incluso en categorías (`RouteTitle.tsx:30–34`); servidor sí usa nombre de categoría. **Hay divergencia en navegación SPA**.
- **C:** `RouteTitle` y `useProductSeo` manipulan `<head>` independientemente; `WorldMapPage` también modifica metadatos. Consolidar para evitar estados transitorios/metas remanentes al cambiar de ruta.
- **C:** descripciones faltantes reciben texto breve del tipo `Mate Indio en Bien Amargos.`; el sitio lo expuso en una ficha pública. **No inventar descripciones:** priorizar fichas con información aportada por los responsables del negocio.
- **C:** productos tienen enlaces internos y breadcrumbs JSON-LD, pero el bloque inicial no contiene especificaciones/precios. En categorías, se publican hasta 18 enlaces; depende del sitemap y cliente para el resto.
- **C:** la galería principal usa `alt` basado en nombre y ordinal (`Producto, foto 2`), aunque existe campo `alt_text` en imágenes; comprobar su uso en toda la experiencia y completarlo editorialmente donde agregue contexto real.
- **H:** potencial duplicación entre variantes, filtros y URLs de campañas; no se cuantificó sin rastreo global.
- **P:** auditoría de H1 y jerarquías **por URL en DOM final**; la presencia en componentes no prueba el DOM post-render.

## 6. AEO y GEO — estado real

- **C:** no hay rutas públicas de artículos/guías individuales en `src/App.tsx`. Existen FAQs y un módulo admin de FAQs, pero no un gestor editorial completo indexable.
- **H:** el contenido actual es más comercial que explicativo; para preguntas como «cómo curar un mate» se necesitan respuestas revisadas y experiencia de los dueños, no páginas generadas en masa.
- **C:** `robots.txt` usa una regla general para bots y no declara políticas específicas para OAI-SearchBot o GPTBot. **No cambiar** sin consultar al propietario.
- **Normativa externa:** OAI-SearchBot corresponde a búsquedas; GPTBot a rastreo potencial para entrenamiento; son controles independientes. Ver https://developers.openai.com/api/docs/bots.
- **Normativa externa:** Google recomienda SEO general, contenido accesible y útil para IA; no requiere schema ni `llms.txt` especiales para aparición garantizada. Ver https://developers.google.com/search/docs/fundamentals/ai-optimization-guide.

## 7. Rendimiento, imágenes, accesibilidad y seguridad

**Verificado en repositorio:**
- `vite.config.ts` separa chunks `radix`, `motion`, `embla`, `query`. React carga rutas admin con `lazy()` y `Suspense`.
- `ProductImage.tsx` reserva contenedor, permite `fetchPriority`, `loading` y decodificación; predeterminado `loading='lazy'`. Revisar qué elementos above-the-fold son LCP y si los parámetros se usan correctamente.
- `public/brand/hero-beach.webp` ocupa **275.348 bytes**; `hero-beach-mobile.webp` **164.730 bytes**; `intro/mate-cebandose-mobile.mp4` **279.252 bytes**. Son **pesos de archivos fuente**, no bytes efectivamente transferidos al abrir la web. Inventario completo `evidence/SOURCE_INVENTORY.json`.
- Hay política de seguridad de cabeceras (`nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) en `server/index.ts:100–106`. No se afirmó CSP existente: revisarla por separado.
- La API y administración usan Zod, cookies y permisos; la seguridad completa necesita pruebas especializadas fuera de la auditoría SEO.

**No medido (P):** LCP, INP, CLS, TTFB, Lighthouse por dispositivo, CrUX p75, Lighthouse accessibility, tamaño real de JS transferido, caché de CDN, consultas MySQL en producción, errores runtime JavaScript y errores de navegación por teclado. No atribuir números ni prometer porcentajes de mejora.

## 8. Matriz priorizada de acciones

**Escala:** P0 = posible inconsistencia con datos comerciales, P1 = alta visibilidad / bajo riesgo relativo, P2 = consolidación, P3 = evolución. **Impacto y esfuerzo son estimaciones cualitativas**, no resultados SEO observados.

| ID | Problema / oportunidad | Estado | Impacto | Esfuerzo | Riesgo de implementación | Prioridad | Primera verificación |
|---|---|---|---|---|---|---|---|
| SEO-01 | JSON-LD de precios base vs promociones comerciales | C, posible divergencia visible | Alto | Medio | Alto si toca pricing | **P0** | Fichas con campaña activa + API catálogo + JSON-LD |
| SEO-02 | Vendedor/Organization entre marcas | C | Alto | Bajo/medio | Medio, exige decisión del cliente | **P1** | Confirmar razón social/vendedor por marca |
| SEO-03 | HTML inicial de producto sin precio/stock visibles | C | Alto | Medio | Medio | **P1** | HTML bruto vs renderizado en 3 fichas |
| SEO-04 | Dos caminos SEO servidor/React con títulos de categorías distintos | C | Alto | Medio | Medio | **P1** | Navegación SPA vs URL directa |
| SEO-05 | Verificar sitemap/robots/HTTP en producción y coberturas | P | Alto | Bajo | Bajo | **P1** | `curl`, GSC, logs de Hostinger |
| SEO-06 | Indexación real, impresiones, páginas detectadas | P | Alto | Bajo (datos) | Bajo | **P1** | Export/permiso Search Console |
| SEO-07 | Categorías sin contenido/descripción editorial gestionable | C | Medio/alto | Medio | Bajo/medio | **P1** | Inventario categorías y contenido aprobado |
| SEO-08 | Políticas de canonical/noindex en filtros y categorías inválidas | C/H | Medio | Medio | Medio | **P2** | Matriz URL/status/directivas |
| SEO-09 | Variantes comparten URL y `variesBy` inferido | C | Medio | Medio | Medio | **P2** | Rich Results Test con variantes reales |
| SEO-10 | Texto alternativo y descripciones breves | C/H | Medio | Medio editorial | Bajo | **P2** | Muestreo imágenes y 20 fichas prioritarias |
| SEO-11 | CWV y rendimiento sin línea base real | P | Alto | Bajo/medio | Bajo | **P1** | PSI + CrUX + Lighthouse por URL |
| SEO-12 | Sección editorial AEO no existe | C | Medio/alto futuro | Alto | Medio | **P2** | Cuestionario y calendario validado por dueños |
| SEO-13 | Políticas específicas de bots IA sin decisión documentada | C/P | Medio | Bajo | Medio reputacional | **P2** | Aprobación del propietario |
| SEO-14 | Métricas de conversión y atribución no validadas | P | Alto para caso de estudio | Medio | Medio privacidad | **P2** | Definir compra vs apertura de WhatsApp |

## 9. QA ejecutada y límites de la auditoría

- `node --experimental-strip-types --test tests/seoV24.test.ts`: **5/5 PASS** (fallback, XML sitemap, redirecciones PHP, robots fuente).
- `node --test tests/productTrashContract.test.mjs`: **5/5 PASS** (regresión básica papelera).
- `npm ci --offline`: **ENOTCACHED**: no disponible `zustand-5.0.15.tgz`. **No** se ejecutaron build, typecheck ni E2E completos.
- `package.json` no define script `lint`; **lint pendiente**.
- No hay snapshots de BD de producción ni acceso a Search Console ni logs de servidor. No hubo tráfico de prueba de compra/WhatsApp ni cambios en producción.

## 10. Condiciones de salida para aprobar V4.1

1. Export de Search Console (páginas, sitemap, consultas, rendimiento; sin compartir credenciales) y muestra de URLs publicadas; o dejar las métricas explícitamente «no disponibles».
2. Verificación externa de `robots.txt`, sitemap y estados HTTP con `curl`/inspección de URL.
3. Confirmación comercial de vendedor, envíos y devoluciones para cada marca, sin inventar políticas.
4. Definir manejo de precios en campañas y selección de variantes como fuente única de verdad SEO/comercial.
5. Crear una rama Git separada en el repositorio real y plan de rollback de despliegue.
6. Ejecutar pruebas y comparar HTML inicial/DOM renderizado en staging con base clonada o datos de prueba representativos.

### Documentación oficial consultada

- Google JavaScript SEO: https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics
- Google datos estructurados de producto: https://developers.google.com/search/docs/appearance/structured-data/product
- Google variantes: https://developers.google.com/search/docs/appearance/structured-data/product-variants
- Google Merchant listings: https://developers.google.com/search/docs/appearance/structured-data/merchant-listing
- Google URLs canónicas: https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- Google búsqueda con IA: https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
- OpenAI crawlers: https://developers.openai.com/api/docs/bots
- Web Vitals: https://web.dev/articles/vitals
