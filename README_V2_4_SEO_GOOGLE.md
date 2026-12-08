# Bien Amargos V2.4 — SEO e indexación

Esta versión parte de **Bien Amargos V2.3.4**. Se enfocó en hacer el contenido público del e-commerce más fácil de rastrear en Google, Bing y buscadores que procesan JavaScript de forma limitada.

## Cambios de código

1. **`robots.txt`:** se eliminó el bloqueo global `/api/` que impedía a robots cargar el catálogo de React. Continúan excluidas rutas de administración, pedidos y procesos internos. `robots.txt` NO sustituye autenticación de la API.
2. **HTML inicial semántico:** inicio, Bien Yerbados, catálogo, fichas y Materos por el mundo entregan títulos, descripciones y enlaces visibles en el HTML inicial antes de la carga de React. El HTML se genera para todas las visitas sin discriminar bots.
3. **SEO por producto:** se conservaron títulos, meta description, canonical, Open Graph, Twitter Cards, JSON-LD `Product`/`ProductGroup` y breadcrumbs, ya presentes en V2.3.4. Se añadió contenido inicial enlazable.
4. **Sitemap dinámico:** `/sitemap.xml` conserva páginas y productos publicados. Ahora admite imagen principal, y sólo `lastmod` verificable, sin parámetros de prioridad ignorados por Google. Se corrigió la coincidencia entre rutas de categoría y URL canónica.
5. **Redirecciones 301:** `catalogo.php`, `index.php`, `productos.php`, `enyerbados.php` y algunas rutas de legado se redirigen a rutas actuales. `producto.php?slug=...` redirige a la ficha correspondiente.
6. **Errores 404 verdaderos:** rutas inexistentes y productos no publicados devuelven HTTP 404 en lugar de una página HTML con HTTP 200.
7. **Redes y navegadores:** se añadieron `og:locale` y `og:site_name`; soporte para verificación de Google (`GOOGLE_SITE_VERIFICATION`) y Bing (`BING_SITE_VERIFICATION`); título y descripción principal más específicos.

## Instalación segura en Hostinger

**Primero:** hacer copia de MySQL, carpeta persistente de imágenes (`$HOME/.bienamargos/uploads` o donde esté configurada) y release anterior.

- Recomendada: subir el ZIP **PARCHE** sobre el código de la **V2.3.4**, manteniendo la estructura de carpetas.
- Alternativa: usar ZIP completo y reemplazar el código fuente; **no borrar ni reemplazar la carpeta de imágenes existente**.
- Node 22; comando de compilación: `npm ci && npm run build`; inicio: `server.js`.
- No ejecutar `db:seed` ni reinicializaciones de producción. **No requiere SQL ni migraciones nuevas.**
- Si Hostinger publica el sitio mediante un artefacto de compilación, recompilar después de subir el código, no basta copiar `.ts` a `dist` ya compilado.

## Verificaciones públicas después de publicar

Abrir desde incógnito en celular y PC:

- `https://bienamargos.com.ar/` — inicio carga, texto/meta propios.
- `https://bienamargos.com.ar/robots.txt` — debe permitir `/api/products` y listar el sitemap.
- `https://bienamargos.com.ar/sitemap.xml` — XML con categorías, productos publicados e imágenes cuando estén configuradas.
- `https://bienamargos.com.ar/catalogo` — catálogo real.
- `https://bienamargos.com.ar/catalogo.php` — debe redirigir con 301 a `/catalogo`.
- `https://bienamargos.com.ar/producto/mate-indio` — revisar URL real (slug) desde el administrador antes de usarla.
- Abrir el código fuente de una ficha publicada (`Ctrl+U`): tiene que incluir `<title>`, canonical, JSON-LD y un `<h1>` con el nombre del producto dentro de `#root`.
- Verificar que una URL de producto inexistente devuelve HTTP 404 con un comprobador HTTP, y que páginas de administración no aparecen indexadas.

**Importante:** si un viejo PHP todavía existe y lo sirve el hosting antes que Node, la redirección declarada en el servidor React NO se ejecutará: localizar el archivo antiguo y hacer una redirección 301 desde el servidor que realmente responda. No borrar archivos antiguos sin respaldo.

## Activar Google Search Console (requiere acceso del propietario)

1. Ir a https://search.google.com/search-console/ y agregar la propiedad **Dominio** `bienamargos.com.ar`.
2. Verificar propiedad mediante registro TXT del DNS, desde Hostinger o el proveedor que gestione los DNS. La verificación de dominio es la opción recomendada porque incluye `www`, HTTPS y HTTP.
3. En **Sitemaps**, enviar `https://bienamargos.com.ar/sitemap.xml` (o sólo `sitemap.xml` según el formulario).
4. En **Inspección de URL**, comprobar inicio, `/catalogo`, `/yerbados` y 3–5 fichas reales y pulsar **Solicitar indexación**.
5. Revisar la sección **Páginas / Indexación**, **Resultados enriquecidos de productos** y **Rendimiento > Búsquedas** semanalmente.

Si Google solicita verificación por etiqueta HTML en lugar de DNS, copiar **sólo el valor** del token a `GOOGLE_SITE_VERIFICATION` en las variables del entorno de Hostinger y reiniciar/desplegar.

Google no garantiza indexación ni posición específica, y los resultados pueden tardar días o semanas.

## Bing / Microsoft Edge y otros buscadores

- Ir a https://www.bing.com/webmasters/ y verificar la web (o importar propiedad desde Search Console cuando esté disponible).
- Enviar `https://bienamargos.com.ar/sitemap.xml`.
- Si Bing exige metaetiqueta, usar `BING_SITE_VERIFICATION` con el valor de `msvalidate.01`.
- Revisar errores de rastreo e indexación.

## Validar datos estructurados y vista compartida

- https://search.google.com/test/rich-results — pegar URL de producto publicado, revisar errores de Product y ProductGroup.
- https://pagespeed.web.dev/ — carga móvil y desktop.
- Compartir una ficha por WhatsApp y comprobar imagen/título; el refresco de caché de vista previa puede demorar.

## Recomendaciones editoriales posteriores

Desde Admin > Productos, crear títulos SEO descriptivos y descripciones únicas: modelo, tipo de mate, material, color y característica real. Evitar textos repetidos entre productos, precios inventados o afirmaciones de envío que no estén confirmadas. Cargar fotos originales nítidas, asignar variantes correctas y mantener los productos publicados con inventario coherente.

Una vez indexado el sitio, considerar contenido útil para búsquedas concretas: cómo cuidar un mate imperial, diferencias entre calabaza y algarrobo, guía de bombillas, selección de yerbas. La oportunidad es crear páginas informativas genuinas, sin contenido artificial de relleno.

## Pruebas y límites

- 5/5 pruebas de funciones SEO nuevas aprobadas con Node 22: markup seguro, sitemap, redirecciones, bloqueo robots.
- Archivos de código modificados comprobados con transpilación TypeScript, sin errores de sintaxis.
- **No se verificó el build total de Vite ni la ejecución integrada contra MySQL/Hostinger**, porque este entorno no dispone de las dependencias del proyecto instaladas. No se realizó conexión a Search Console; debe efectuarla el titular.
- No se modificaron productos, usuarios, órdenes, imágenes ni base de datos. No se puede afirmar todavía que Google haya indexado la versión nueva.

## Archivos relevantes

- `server/seo.ts`
- `server/seoFallback.ts` (nuevo)
- `server/index.ts`
- `src/components/storefront/RouteTitle.tsx`
- `index.html`
- `public/robots.txt`
- `.env.example`
- `tests/seoV24.test.ts`
- `package.json` (versión 2.4.0)
