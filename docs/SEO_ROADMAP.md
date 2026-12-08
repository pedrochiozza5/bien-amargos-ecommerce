# Bien Amargos — Roadmap SEO, AEO & GEO V4.0 → V5.0

**El único entregable ejecutado es la auditoría V4.0.** Este documento es un **plan técnico**, no un registro de cambios aplicados a la plataforma. La aprobación, implementación, QA y despliegue de cada fase se realizarán por separado.

## Principios de ejecución

1. Tomar `3.0.14.1` como base de auditoría, **pero contrastar con el commit/ZIP efectivamente desplegado** antes de crear la rama de implementación.
2. Repositorio Git real: rama por fase `feature/v4-1-seo-engine`, PR revisable, commits pequeños, changelog y rollback. El ZIP revisado no incluye `.git`.
3. Producción solo con autorización explícita; backups de DB, `uploads` y configuración; staging primero.
4. No cambiar stock, variantes, promociones, pedidos, carrito, VAPID ni Checkout por WhatsApp para conseguir un resultado SEO.
5. No crear contenido ni reviews inventadas; no asumir precios o políticas que no estén en los datos de negocio.
6. Sin cifras falsas: dashboards sin fuente deben mostrar «no disponible» y no cero simulado.
7. Diferenciar compatibilidad técnica de **resultados** medidos en buscadores; no prometer aparición/citación en herramientas generativas.

## Orden recomendado

| Etapa | Alcance principal | Dependencias | Resultado verificable | Riesgo |
|---|---|---|---|---|
| **V4.0 — Auditoría** | Código, HTML inicial, rutas, SEO, baseline, riesgos y plan | ZIP V3.0.14.1 + web pública | `docs/SEO_AUDIT.md`, `SEO_BASELINE.md`, `SEO_ROADMAP.md` | Bajo — **hecho** |
| **V4.1 — Motor SEO** | Metadatos por ruta, canonical/noindex, paridad de precio/stock, fallback HTML, redirecciones, sitemap y 404 | Verificar BD y precios reales; GSC si disponible | HTML inicial y DOM coherentes, 301/404 correctas, sin regresiones | Medio |
| **V4.2 — Datos estructurados** | Product/Group/Offer/Brand/Breadcrumb validables; políticas reales si existen | V4.1; políticas comerciales aprobadas | Validadores externos sin errores relevantes; paridad visible | Medio |
| **V4.3 — AEO editorial** | Universo Matero (nombre sujeto a aprobación), artículos en borrador, revisión humana | Cuestionario de dueños; fotos y fuentes reales | URLs editoriales indexables tras aprobación, estructura semántica | Medio/alto |
| **V4.4 — GEO responsable** | Coherencia de entidad, transparencia, accesibilidad a bots, contenido verificable | V4.1–4.3; aprobación de robots | Política de rastreo documentada; pruebas en HTML | Medio |
| **V4.5 — CZ Visibility** | Diagnóstico admin, SEO editor, auditoría de schema, artículos, trazabilidad | V4.1–4.4, permisos | Dashboard con origen de datos y auditorías, sin score oficial ficticio | Alto |
| **V4.6 — CWV/Accesibilidad** | LCP/INP/CLS, imágenes, scripts, teclado, contraste | Baseline PSI/CrUX real | Diferencia pre/post en condiciones comparables | Medio |
| **V4.7 — Métricas** | Search Console, GA4 opcional, Bing, Merchant si aplica | Consentimientos y permisos mínimos | Datos con fuente y fecha, sin números simulados | Medio/alto |
| **V5.0 — Caso CZTECNO** | Documento técnico/comercial verificable, métricas comparables | Autorización de marca + series temporales | Caso de estudio con evidencia y límites explícitos | Bajo/medio |

---

## Plan de ingeniería preciso — V4.1

### 4.1.A. Preparación y decisión de arquitectura

**Decisión preliminar:** conservar Fastify como generador de respuesta HTML para rutas públicas y React como capa interactiva. El código ya dispone de `renderSeoDocument`, `initialMarkup` y JSON-LD inicial. **No migrar de framework** sin reproducir un problema concreto que requiera SSR React completo. Evaluar en staging tres opciones:

| Alternativa | Ventaja | Costo/riesgo | Veredicto preliminar |
|---|---|---|---|
| Refactor del HTML inicial Fastify existente + contenido comercial verificable | Menor cambio, Hostinger compatible, conserva SEO actual | Requiere disciplinar duplicación con React | **Preferida en V4.1** |
| Prerender estático de algunas rutas con datos públicos | Mejora HTML sin ejecutar React por cada petición | Invalidación frecuente cuando cambian precios/stock/stock/campañas | Solo home/guías estables, si conviene |
| SSR React con Vite/Fastify en todas las rutas | Paridad total de componentes | Mayor complejidad, hidratación, dependencias y caching | No justificado hoy; medir antes |

**Gate de entrada:** confirmar commit real y dependencias; verificar tabla `products`, categorías, migraciones aplicadas y configuración `PUBLIC_URL` **sin consultar `information_schema` si la cuenta Hostinger no tiene permisos**. Inspeccionar con `SHOW COLUMNS FROM products`, `SHOW COLUMNS FROM categories` y `SHOW TABLES`, con lectura autorizada. El `database/schema.sql` base no contiene todos los campos que las rutas actuales consumen (`seo_title`, `seo_description`, etc.); auditar el origen histórico de esas columnas. No ejecutar `db:init` ni `db:seed` contra producción como atajo.

### 4.1.B. Diseño compartido de metadatos y comercio

**Objetivo:** un solo contrato para datos visibles y metadatos, coherente entre servidor y cliente.

**Archivos existentes a inspeccionar/modificar durante la fase (NO modificados ahora):**

| Ruta | Trabajo previsto |
|---|---|
| `server/seo.ts` | Convertir `buildSeoData` en orquestador; obtener el modelo SEO desde una representación comercial consistente; estados 404, canonical, social y JSON-LD |
| `server/seoFallback.ts` | Renderizar precio ARS, disponibilidad y enlaces apropiados en el HTML inicial de ficha, con escape y límites seguros; mantener misma información que React |
| `server/index.ts` | Validar enrutamiento 301/404, caché de HTML de producto, cabeceras/noindex y estatus de rutas históricas; no interferir API/admin |
| `server/routes/catalog.ts` | **Reutilizar** las reglas efectivas de promociones/variantes y precio público; evitar nueva lógica de precio divergente |
| `server/lib/marketing.ts` | Integración de solo lectura con cotización efectiva; preservar motor comercial |
| `src/components/storefront/RouteTitle.tsx` | Dejar de sobrescribir títulos de categorías y uniformar robots/canonical en navegación SPA |
| `src/lib/useProductSeo.ts` | Consumir el contrato compartido para nombre/precio/stock y no generar una segunda estructura divergente |
| `src/pages/store/CatalogPage.tsx`, `src/pages/store/ProductPage.tsx` | Asegurar breadcrumbs/enlaces semánticos y paridad entre visible y SEO, sin modificar compra |
| `src/pages/store/NotFoundPage.tsx` | Verificar interacción/HTTP 404 sin alterar estética aprobada |
| `src/pages/admin/AdminProductEditor.tsx` | Preservar título y meta existentes; advertir cambios de slug solo si se aprueba el flujo de redirecciones |
| `public/robots.txt` | **Solo auditar** y actualizar rutas técnicas si hace falta; no cambiar permisos de bots IA sin aprobación |
| `index.html` | Revisar meta estática como fallback sin imponer home sobre rutas dinámicas |
| `database/schema.sql`, `database/migrations/*` | Alinear documentación/esquema nuevo con migraciones existentes; cualquier SQL debe ser aditivo y aprobado |
| `tests/seoV24.test.ts` y nuevos tests | Reglas de canonical, bots, rutas, price parity y SSR HTML |

**Archivos nuevos propuestos, sujetos a implementación:**

- `src/shared/seo/seoTypes.ts`: contratos puros `SeoPageModel`, `SeoProductPresentation`, `SeoBreadcrumb`, `SeoRobotsPolicy` sin dependencias de React/MySQL.
- `src/shared/seo/seoTags.ts`: funciones puras de escape, título, description, canonical, OG y JSON-LD básico.
- `server/lib/publicSeoProduct.ts`: consulta SQL + resolución de stock/precios/promos usando el mismo motor comercial; el servidor sigue siendo autoridad.
- `server/lib/publicSeoCatalog.ts`: nombres/descripciones de categorías, reglas de filtros y enlaces paginados.
- `tests/seoRoutesV41.test.ts`: status/Location/Cache-Control/robots/title/URL con fixtures y servidor de pruebas.
- `tests/seoPriceParityV41.test.ts`: casos productos simples, variantes, campañas activas, sin stock y papelera.
- `tests/seoSecurityV41.test.ts`: escape de HTML/JSON, URLs no válidas, slug malformado y consultas seguras.
- `docs/V4_1_IMPLEMENTATION.md`, `docs/V4_1_ROLLBACK.md`: pruebas, migración, resultados, reversión.

**Criterio técnico central:** si una promoción cambia el precio público, la representación para buscadores debe reflejar el mismo `effectivePrice` que se ve en el detalle correspondiente, calculado para el mismo contexto temporal/variante. No duplicar reglas promocionales en componentes de UI. Las políticas de vendedor de cada marca requieren validación comercial antes de modificar `Organization`/`seller`.

### 4.1.C. Endpoints/rutas impactados (inventario propuesto)

| Método / URL | Estado actual en fuente | Cambio V4.1 propuesto |
|---|---|---|
| `GET /` | HTML inicial con H1/home | Mantener URL; revisar semántica y OG/organization |
| `GET /yerbados` | HTML inicial de segunda marca | Corregir branding semántico tras aprobación |
| `GET /catalogo` | HTML inicial con 18 enlaces como máximo | Definir estrategia de enlazado y paginación rastreable; canonicals por filtros |
| `GET /catalogo?brand=enyerbados` | Vista por segunda marca | Garantizar metas de marca consistentes |
| `GET /catalogo?category=:slug` | Título de categoría en servidor; cliente usa título general | Paridad servidor/SPA y tratamiento categoría inexistente |
| `GET /producto/:slug` | HTML inicial limitado + JSON-LD | Precio/stock/variantes representativos y consistentes; 404/410 según política |
| `GET /sitemap.xml` | Dinámico | Mantener solo URL indexable/canónica; control de fechas/estados/migraciones |
| `GET /robots.txt` | Estático en `public/` | Comprobar HTTP real y recursos no bloqueados; política de bots separada más adelante |
| `GET /catalogo.php`, `/producto.php?slug=` | 301 antiguas | Conservar tests y mapa; no romper enlaces históricos |
| `GET /admin/*`, `/checkout`, `/resenas` | Meta noindex en servidor | Revalidar HTTP/noindex; nunca exponer datos sensibles en HTML |
| `GET /api/products*` y API de catálogo existente | Entrega productos y precios efectivos | Mantener contrato o agregar campos compatibles si se necesita; no romper carrito |
| `GET /api/admin/*` | Privados | Sin ampliación pública en V4.1; registrar permisos si hay cambios internos |

**No se justifica todavía un endpoint externo nuevo de SEO.** Servir HTML SEO desde las rutas públicas existentes resulta más simple y auditable. Un endpoint de diagnóstico administrativo se reserva para V4.5.

### 4.1.D. Estrategia de URLs y categorías

- No cambiar slugs existentes por motivos estéticos sin inventario de redirecciones.
- Canonical self-reference para una categoría indexable por marca y slug válido; búsqueda textual y filtros de poco valor no indexables cuando corresponda.
- Contrastar `brand`+`category`, `q`, `favorites`, orden y otros parámetros realmente usados en la UI.
- Categorías inválidas: resolver explícitamente si deben devolver 404 o redirigir a la categoría principal. Evitar `200 + noindex` como situación accidental.
- Productos archivados: mantener historial de pedido; decidir 404/410/301 a sustituto **solo si hay alternativa realmente equivalente**. No redirigir indiscriminadamente todos los productos a home.
- Producto con slug modificado: registrar URL vieja y aplicar 301 con cadena de redirección máxima de un salto, si se aprueba.

### 4.1.E. Posibles cambios de MySQL (NO ejecutar en V4.0)

**Migración obligatoria de V4.1:** **ninguna confirmada aún**. El refactor de HTML, canonical y reglas puede abordarse sin SQL si el esquema de producción ya contiene los campos existentes. Esta decisión debe comprobarse en staging.

**Migraciones aditivas opcionales, solo tras comprobar esquema y autorizar:**

1. `categories.seo_title VARCHAR(190) NULL` y `categories.seo_description VARCHAR(320) NULL` para texto editorial por categoría si el cliente aprueba ese editor.
2. Tabla `seo_redirects` (`id`, `old_path` único, `new_path`, `http_status` restringido a 301, timestamps y referencia a producto opcional) para redirecciones de slugs cambiados. Proteger bucles/cadenas y entradas arbitrarias.
3. Registro/auditoría de cambios SEO si se decide crear en V4.1 en vez de V4.5; preferir reutilizar `audit_logs` actual cuando sea adecuado.

**Método Hostinger:** migraciones pequeñas con `ALTER TABLE` explícitos **después de `SHOW COLUMNS`**, respaldo y comprobación de cada statement; evitar rutinas que consulten `information_schema` o ejecuten `PREPARE` si el usuario de la cuenta carece de permisos. Mantener rollback y copia de la estructura anterior. Las migraciones no deben tocar fotos, pedidos ni stock.

### 4.1.F. Pruebas obligatorias y criterios de aceptación

1. **Paridad SEO**: en muestras de ambas marcas, `title`, description, canonical y robots del HTML inicial coinciden con DOM tras navegar sin recargar.
2. **Paridad comercial**: en producto simple, variante, agotado, oferta y descuento por campaña, precio y stock del JSON-LD coinciden con datos visibles, sin falsificar descuentos.
3. **HTTP correcto**: 200 válidas, 301 rutas históricas, 404/410 cuando corresponda; `Location`, `X-Robots-Tag` verificados en staging.
4. **Sitemap**: XML válido, URLs absolutas de productos publicados, imágenes accesibles, sin home/checkout/admin duplicados ni entradas privadas.
5. **Robots y bots**: `robots.txt` HTTP 200, no bloquear JS/CSS/API necesarios, sin cambios de OAI-SearchBot/GPTBot antes de aprobarlos.
6. **Datos estructurados**: Schema Markup Validator y Rich Results Test en páginas concretas, con registro de errores y advertencias; se deja el rediseño profundo a V4.2.
7. **Regresión ecommerce**: catálogo, variantes, precio real, stock, carrito, pedido registrado, apertura WhatsApp, reseñas, login, permisos y ambos storefronts.
8. **Calidad**: `npm ci`, `npm run typecheck:web`, `npm run build`, `npm test`, `npm run test:e2e` si staging está disponible. Crear pipeline lint y ejecutarlo antes de producción; hoy no hay script.
9. **Trazabilidad**: capturas y snapshots de HTML crudo y post-JS, por URL y hora, en PC y mobile.
10. **Salida**: PR revisado, migración (si corresponde), guía Hostinger y rollback completos, aprobación del dueño.

### 4.1.G. Despliegue y rollback

- **Previa:** snapshot DB + backup `uploads` + variables de entorno + lista de rutas canónicas/sitemap. No copiar secretos a repositorio.
- **Staging:** usar base de prueba anonimizando datos de clientes; validar MySQL real Hostinger, rutas y build; comparar HTML y métricas con producción sin alterar el sitio.
- **Publicación:** feature flag o release de código atómico en Hostinger; registrar commit y timestamp. Purga selectiva de caché si hay SEO HTML cacheado.
- **Rollback:** volver al release anterior **sin borrar datos**. Si se aplicó SQL aditivo, generalmente se pueden conservar nuevas columnas/tablas durante rollback en lugar de ejecutar `DROP`; documentar compatibilidad exacta.
- **Monitoreo:** errores 5xx, estado sitemap, canonical, compras, creación de pedidos y notificaciones durante ventana posterior al deploy.

---

## Plan posterior resumido

### V4.2 — Schema

Validar `Organization` y `Brand` de las dos marcas y propietario real; `Product`/`ProductGroup`/`Offer` con stocks, precios y promociones; `BreadcrumbList` por ruta; reseñas auténticas y visibles solo cuando corresponda. Antes de agregar política de envíos/devoluciones consultar costos, cobertura y plazos reales. No añadir `FAQPage` por expectativa de rich result: su elegibilidad en Google es restringida.

### V4.3 — Guía Matera / Universo Matero

Cuestionario a responsables de negocio, autor/revisor reales y fecha de revisión. CMS con borrador → revisión → publicado, slug permanente y vínculos internos. Contenido original y útil, sin autopublicación ni páginas masivas. Cambios de esquema editorial por migración autorizada.

### V4.4 — GEO

Revisar identidad y coherencia de hechos comerciales, información de contacto, HTML accesible y estrategia de bots. Distinguir **OAI-SearchBot (búsqueda)** de **GPTBot (entrenamiento)**; registrar decisión explícita del propietario. `llms.txt` sólo como experimento opcional medido, no requisito.

### V4.5 — CZ Visibility

Panel SEO/edición/historial de auditorías, permisos, entrada sanitizada, publicación editorial, informe de problemas por URL. No inventar «score Google»; todo indicador interno con fórmula visible. Integraciones privadas sólo con credenciales de servidor.

### V4.6 — Rendimiento y a11y

Medir antes de tocar. Foco en LCP home, imágenes responsive, fuentes, precarga selectiva, control de JS, INP de filtros/carrito, CLS de galerías. Teclado y lector de pantalla, contraste, errores de formulario. Guardar laboratorio y campo por separado.

### V4.7 — Integraciones y medición

GSC API, GA4 opcional bajo autorización, PageSpeed, Bing, Merchant Center si existe elegibilidad. Oauth con scope mínimo, sin credenciales en frontend. Separar pedido pendiente, clic WhatsApp, pago confirmado e ingreso acreditado. Reportes por marca/URL y períodos equivalentes.

### V5.0 — Caso de estudio CZTECNO

Reporte de problemas reales, código y pruebas, decisiones técnicas, métricas antes/después equivalentes, limitaciones y próximos pasos. Revisión con los responsables comerciales y autorización antes de publicar resultados o capturas con información de clientes.

## Próxima aprobación requerida

**Aprobar exclusivamente el alcance de V4.1** luego de recibir datos de Search Console y de confirmar contrato de marca/vendedor si están disponibles. Si no se cuenta con los datos, es viable comenzar las correcciones técnicas de riesgo comprobado en staging, dejando la medición de impacto explícitamente pendiente. **No se inició implementación ni se ejecutaron migraciones en V4.0.**
