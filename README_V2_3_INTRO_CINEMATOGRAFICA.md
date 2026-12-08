# Bien Amargos V2.3 — Intro cinematográfica

## Resumen

Se añadió una presentación de marca con el archivo `matecebado.mp4` que proporcionaste. El clip fue recortado para eliminar las bandas negras del archivo horizontal y se exportaron dos versiones **sin audio** y con codificación H.264 compatible con navegadores modernos.

| Archivo | Uso | Resolución | Tamaño aprox. |
| --- | --- | --- | --- |
| `public/intro/mate-cebandose-mobile.mp4` | Mobile | 540 × 978 | 273 KB |
| `public/intro/mate-cebandose-desktop.mp4` | Desktop, fondo desenfocado + toma vertical central | 960 × 540 | 127 KB |
| `public/intro/mate-cebandose-poster.webp` | Imagen de respaldo mobile | 540 × 978 | 36 KB |
| `public/intro/mate-cebandose-poster-desktop.webp` | Imagen de respaldo PC | 960 × 540 | 20 KB |

- Duración del clip: **3,33 segundos**. Intro con salida gradual al finalizar.
- Texto: **Bien Amargos** y **Rondas en todos lados.**
- Botón **Saltar intro** accesible, y tecla `Esc` para salir.
- Protección: la presentación termina también si falla el video, y tiene un timeout máximo para no bloquear el acceso al sitio.
- Una vez por sesión de pestaña/navegador, mediante `sessionStorage` (no se requiere cookies ni base de datos).
- Se activa **solamente en `/`**, la portada de Bien Amargos. Acceder directamente a `/yerbados`, catálogo, ficha de producto, carrito o admin **no muestra la intro**.
- Cuando el navegador declara `prefers-reduced-motion: reduce` o ahorro de datos, se omite la intro.
- Mientras corre el video, el resto de la tienda se sigue montando/cargando por detrás; no se retienen pedidos ni se modifica la lógica del carrito.

## Ubicación del código

- `src/components/storefront/BrandIntro.tsx`: presentación, temporizadores, sesión, reproducción y botón.
- `src/lib/brandIntro.ts`: reglas de elegibilidad testeables.
- `src/App.tsx`: montaje sólo al visitar la portada Bien Amargos.
- `src/styles.css`: versión responsive y transiciones.
- `public/intro/`: videos y posters optimizados.
- `tests/intro.test.ts`: controles de elegibilidad y exclusión por rutas.

## Instalación segura en Hostinger

1. **No reemplaces la tienda activa directamente.** Hacé copia de seguridad de MySQL, uploads y la configuración actual.
2. Descomprimí este ZIP en una carpeta de pruebas y mantené tu `.env` real o las variables de Hostinger. No uses `.env.example` como credencial real.
3. Usá Node.js 22. Ejecutá `npm ci`, luego `npm run build`, luego `npm start` según tu despliegue habitual.
4. Visitá `/intro/mate-cebandose-mobile.mp4` y `/intro/mate-cebandose-desktop.mp4` para comprobar que Hostinger entrega los archivos con código HTTP 200 y tipo `video/mp4`.
5. Abrí la home en móvil (Safari iOS y Chrome Android), revisá la reproducción, sonido silenciado, safe area, botón para saltar, cierre y paso a la home.
6. Volvé a cargar la home **en la misma sesión**: no debe volver a verse. Cerrá la sesión/ventana para comprobar el nuevo ingreso.
7. Probá con `/?probar-intro=1` para mostrarla de nuevo, incluso si ya la viste, y `/?sin-intro=1` para omitirla.
8. Verificá portada de Bien Yerbados (`/yerbados`), catálogo, ficha de producto, carrito, checkout WhatsApp y administración: no se han modificado esos módulos.
9. Sólo después de esas verificaciones, desplegá con posibilidad de volver al release anterior.

**No hay cambios de tablas ni nuevas migraciones SQL en esta V2.3.** Se mantienen las migraciones previas de V2.1/V2.2/V2.2.1 dentro del ZIP para instalaciones que aún las requieran; no es necesario reejecutarlas si ya fueron aplicadas. No ejecutes `db:seed` en producción.

## Pruebas y límites de verificación

- Se ejecutaron 4 pruebas específicas sobre decisión de mostrar la intro, rutas excluidas, configuración de accesibilidad/ahorro de datos y reproducción forzada mediante parámetro.
- Se verificaron con FFprobe ambos archivos de video, duración, resolución y peso; ambos contienen sólo video H.264 sin pista de audio.
- Se revisó la sintaxis del TS/TSX modificado con el parser de TypeScript.
- `npm ci --offline` falló por paquetes ausentes en caché; el intento normal agotó el tiempo de conexión. Por eso **no se verificaron aquí** el build integral de Vite, las pruebas visuales de la web real ni la instalación en Hostinger. La prueba de navegador local también fue bloqueada por el entorno.
- **El resultado requiere validación en staging antes de producción.**
