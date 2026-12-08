# Bien Amargos V4.0 — Línea base SEO/AEO/GEO

**Fecha:** 2026-12-08 (Argentina, UTC−03:00). **Estado:** línea base **parcial** de código y exposición web; **NO** representa una medición integral de producción. **No hay métricas inventadas.**

## 1. Inventario y origen de los datos

| Dimensión | Resultado hoy | Fuente | Cobertura/confianza |
|---|---|---|---|
| Versión de código auditada | `3.0.14.1` | `package.json` del ZIP completo | Alta: fuente distribuida; deploy exacto no confirmado |
| Infraestructura declarada | React/Vite/Fastify/MySQL, Node `>=22` | `package.json`, `server/index.ts` | Alta como arquitectura fuente; Hostinger real no inspeccionado |
| HTML inicial de home | H1, descripción y enlaces semánticos | `server/seo.ts`, `seoFallback.ts`; consulta pública `/` | Alta para existencia, sin headers completos |
| HTML inicial de catálogo | H1, texto y hasta 18 enlaces a productos por marca/categoría | Código + consulta pública `/catalogo` | Alta en muestra; no cubre totalidad del catálogo |
| HTML inicial de producto | H1, descripción, imagen y enlaces; **sin precio/stock visibles en `initialMarkup`** | Código y muestras `/producto/mate-indio` y `/producto/imperial-de-algarrobo-liso` | Alta |
| Precios/stock en JSON-LD | `Product`/`ProductGroup` + `Offer` calculado desde datos base | `server/seo.ts` | Alta para fórmula de código; no validado con precio efectivo real |
| Sitemap dinámico | Implementado | `server/seo.ts:138–154` | Alta en código; **NO verificado públicamente** |
| Robots | Existe configuración fuente | `public/robots.txt` | Alta en código; **NO verificado públicamente** |
| Redirección histórica | `/catalogo.php` → `/catalogo` | Consulta externa | Observada |
| Productos activos totales | **No disponible** | Requiere consulta SQL autorizada | — |
| Categorías públicas totales | **No disponible** | Requiere consulta SQL autorizada | — |
| URLs realmente indexadas | **No disponible** | Google Search Console | — |
| URLs enviadas/descubiertas en Google | **No disponible** | Search Console → Páginas/Sitemaps | — |
| Clics orgánicos | **No disponible** | Search Console | — |
| Impresiones orgánicas | **No disponible** | Search Console | — |
| CTR orgánico | **No disponible** | Search Console | — |
| Posición media | **No disponible** | Search Console | — |
| LCP p75 móvil/escritorio | **No disponible** | CrUX / campo | — |
| INP p75 móvil/escritorio | **No disponible** | CrUX / campo | — |
| CLS p75 móvil/escritorio | **No disponible** | CrUX / campo | — |
| TTFB / Lighthouse | **No disponible** | PSI/Lighthouse con ejecución documentada | — |
| Sesiones/conversiones orgánicas | **No disponible** | GA4, si se conecta legalmente y con permisos | — |
| Pedidos registrados por tráfico orgánico | **No disponible** | UTM + evento checkout; estado y atribución | — |
| Ventas pagadas | **No disponible** | Checkout por WhatsApp no confirma automáticamente el pago | — |
| Menciones verificadas por motores generativos | **No disponible** | Protocolo de búsqueda documentado | — |
| Logs de OAI-SearchBot / Googlebot / Bingbot | **No disponible** | Logs reales Hostinger (si accesibles) | — |

**Prohibido interpolar datos:** el recuento de enlaces de un bloque inicial y los fragmentos cacheados de buscadores **no** prueban cuántos productos existen, cuántas URLs están indexadas ni cuántas personas visitan el sitio.

## 2. Baseline técnico de archivos (no mide velocidad de red)

Extraído del ZIP `3.0.14.1`, SHA-256 incluido en `evidence/SOURCE_INVENTORY.json`:

- 19 archivos `src/**/*.ts` y 67 `src/**/*.tsx` (inventario local).
- 29 archivos TypeScript del servidor.
- 17 archivos `.ts` en `tests/`, más pruebas `.mjs`.
- Carpeta `public/`: **56 archivos, 4.781.593 bytes** descomprimidos.
- Imagen `public/brand/hero-beach.webp`: **275.348 bytes**.
- Imagen `public/brand/hero-beach-mobile.webp`: **164.730 bytes**.
- Vídeo `public/intro/mate-cebandose-mobile.mp4`: **279.252 bytes**.
- Comando `npm run build` definido, pero no fue ejecutable sin dependencias; por ende no tenemos tamaño de bundle final ni métricas Lighthouse confiables.

El tamaño de origen **no implica** que todos esos recursos se descarguen en cada página ni permite atribuir un LCP concreto.

## 3. Estado de pruebas de la auditoría

| Comando | Estado | Interpretación |
|---|---|---|
| `node --experimental-strip-types --test tests/seoV24.test.ts` | **5/5 PASS** | Funciones aisladas de fallback, sitemap y robots del proyecto |
| `node --test tests/productTrashContract.test.mjs` | **5/5 PASS** | Contratos estáticos de papelera y productos |
| `npm ci --offline --ignore-scripts --no-audit --no-fund` | **BLOQUEADO** | ENOTCACHED en `zustand-5.0.15.tgz` |
| `npm run build` | **NO EJECUTADO** | Dependencias no instaladas |
| `npm run typecheck:web` | **NO EJECUTADO** | Dependencias no instaladas |
| `npm test` completo | **NO EJECUTADO** | Dependencias no instaladas |
| `npm run test:e2e` | **NO EJECUTADO** | No hay entorno instalado/conectado |
| `npm run lint` | **NO EXISTE** | No hay script ni configuración de lint declarada |

Fuente adicional: `evidence/TEST_RESULTS.md`.

## 4. Muestra de URLs para futura línea base reproducible

| ID | URL / patrón | Propósito | Evidencia pública actual |
|---|---|---|---|
| U01 | `https://bienamargos.com.ar/` | Home Bien Amargos, LCP/organización | Bloque inicial visible |
| U02 | `/yerbados` | Home Bien Yerbados, identidad de marca | Bloque inicial visible |
| U03 | `/catalogo` | Listado general, canonicals y enlazado | Bloque inicial visible |
| U04 | `/catalogo?brand=enyerbados` | Catálogo segunda marca | Bloque inicial visible |
| U05 | `/producto/mate-indio` | Ficha producto simple, contenido escaso | Bloque inicial visible |
| U06 | `/producto/imperial-de-algarrobo-liso` | Ficha con descripción | Bloque inicial visible |
| U07 | `/catalogo.php` | Control de 301 histórica | Redirección observada |
| U08 | `/materos-por-el-mundo` | Contenido de marca y mapa | Fuente inspeccionada; respuesta externa pendiente |
| U09 | `/checkout` | Verificar noindex y código esperado | Fuente inspeccionada; respuesta externa pendiente |
| U10 | `/admin` | Verificar noindex, autenticación | Fuente inspeccionada; respuesta externa pendiente |
| U11 | `/robots.txt` | Rastreo | Consulta externa falló: **estado real no determinado** |
| U12 | `/sitemap.xml` | Descubrimiento | Consulta externa falló: **estado real no determinado** |
| U13 | `/producto/[slug-inexistente]` | 404 real, noindex, enlaces | Código inspeccionado; HTTP directo pendiente |
| U14 | `/catalogo?q=mate` | Filtro con noindex | Código inspeccionado; HTTP directo pendiente |
| U15 | `/catalogo?brand=enyerbados&category=[slug-real]` | Canonical categoría | Resolver slug real desde DB, pendiente |

**Control de comparación:** repetir exactamente U01–U15 antes y después, con mismo país, equipo, navegador, conectividad simulada y horario cuando corresponda; registrar cambios de catálogo/promociones que puedan modificar resultados.

## 5. Protocolo de medición pendiente

### Search Console — exportaciones requeridas

Para propiedad `https://bienamargos.com.ar/` o propiedad de dominio correspondiente, con acceso autorizado:

1. **Rendimiento en resultados de búsqueda**, períodos de 28 y 90 días: clics, impresiones, CTR, posición; pestañas «Consultas» y «Páginas», separadas cuando sea posible por dispositivo y país.
2. **Indexación → Páginas:** indexadas, excluidas, «Rastreada actualmente sin indexar», «Descubierta actualmente sin indexar», canónica elegida por Google y ejemplos.
3. **Sitemaps:** última lectura, rutas procesadas y advertencias.
4. **Inspección de URL** para U01/U03/U05/U06 y 2 productos con variantes. Comparar HTML renderizado y el canonical seleccionado por Google.

No compartir cookies, contraseñas ni claves API en los documentos.

### Rendimiento y Core Web Vitals

Ejecutar Google PageSpeed Insights **mobile y desktop**, al menos tres ejecuciones por URL U01/U02/U03/U05/U06 (anotar timestamp y herramienta). Capturar Lighthouse y **separar** de la experiencia real CrUX por origen/URL. Si CrUX no tiene datos, anotar «sin datos de campo». Para LCP/INP/CLS preferir p75 de 28 días, sin comparar medianas con percentiles.

Objetivos de referencia a contrastar con métricas reales (no «resultados actuales»): **LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1** en p75. Fuente: https://web.dev/articles/vitals.

### Medición comercial y atribución

- **Pedido registrado**: evento verificable cuando MySQL registra el pedido, distinto de «WhatsApp abierto» y de «pago confirmado».
- **Inicio de checkout** y **clic de WhatsApp**: eventos separados, con consentimiento aplicable y sin datos personales en analytics.
- **Venta efectivamente confirmada**: requiere estado de gestión validado por negocio, no derivarlo automáticamente de un clic.
- **Tráfico desde IA**: registrar referers/UTM identificables, sabiendo que muchos no llegan etiquetados. Las apariciones/citas deben anotarse con fecha, consulta, plataforma y enlace de evidencia; no extrapolar frecuencia.

### Periodicidad recomendada

- **T0** antes de desplegar V4.1 (si se habilita export/captura).
- **T+7** control de regresiones técnicas y cobertura/canónicos.
- **T+28** primera lectura de Search Console/CrUX en ventanas equivalentes.
- **T+56 / T+90** tendencias con segmentación por marca/landing y cambios de catálogo; no atribuir causalidad automáticamente.

## 6. Riesgos de interpretación

- Search Console y GA4 usan definiciones distintas; no comparar clics con sesiones como si fueran iguales.
- Un 200 del servidor no garantiza indexación; un sitemap no garantiza indexación.
- Un resultado JSON-LD válido no garantiza rich snippets.
- CrUX no siempre ofrece datos de URL individuales.
- La web puede mostrar promociones diferentes en momentos diferentes; capturar campaña, fecha y variante al comparar precios.
- Las respuestas de herramientas automáticas no constituyen prueba de que todo el dominio esté rastreable ni de que todos los errores HTTP sean inexistentes.

**Estado final de baseline:** hay **observaciones técnicas verificables y una muestra de contenido público**; **la línea base de resultados SEO, rendimiento real y visibilidad GEO sigue pendiente de acceso/medición autorizada**.
