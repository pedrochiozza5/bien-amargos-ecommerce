# Bien Amargos V2.3.1 — Corrección de intro breve

## Síntoma
La intro del mate cebándose aparece un instante y desaparece.

## Diagnóstico
En `src/components/storefront/BrandIntro.tsx`, la V2.3 tenía `onError={finish}` en el video. Cualquier fallo de carga/compatibilidad del MP4 activaba `finish` inmediatamente, sin tiempo mínimo de presentación. Los dos archivos MP4 del paquete son válidos (H.264, 3,33 s), pero su presencia en el paquete no prueba cómo los sirve Hostinger.

## Solución aplicada
- Reemplazo de `onError={finish}` por un estado que conserva el poster y el logo.
- Duración mínima **3,3 s**, salvo cuando el visitante pulsa **Saltar intro** o Escape.
- Si el archivo falla o no comienza en 1,8 s, poster de respaldo con salida a ~3,9 s.
- Límite absoluto de 6,8 s si la reproducción queda trabada.
- El video `src` se elige de forma explícita para mobile y desktop; simplifica el soporte de navegadores.
- La clave de sesión cambia a `bienamargos:intro:v2.3.1:seen`, de modo que se puede probar sin borrar datos antiguos.
- Se mantienen los medios MP4 originales de V2.3, la home y el resto de funcionalidades anteriores.

## Publicación en Hostinger
1. Generar **backup** de archivos, MySQL y `uploads` antes de actualizar.
2. Desplegar este código en **staging** con Node.js 22, manteniendo variables de entorno existentes.
3. Ejecutar `npm ci`, `npm run build` y arrancar como de costumbre.
4. Verificar estas URL directamente en el navegador:
   - `/intro/mate-cebandose-mobile.mp4`
   - `/intro/mate-cebandose-desktop.mp4`
   - `/intro/mate-cebandose-poster.webp`
   Cada MP4 debe devolver HTTP 200, `Content-Type: video/mp4` y reproducirse; si devuelve `text/html` o 404, corregir publicación/ruta estática.
5. Probar la página de inicio con `/?probar-intro=1`; la intro debe durar al menos 3,3 s. En error, la imagen fija debe permanecer ~3,9 s.
6. Probar botón **Saltar intro**, la segunda entrada en la misma sesión, mobile y desktop.
7. Probar `/?sin-intro=1`, Bien Yerbados, catálogo, variantes y carrito.
8. Publicar en producción sólo tras probar la reproducción real y el build.

## Alcance de la verificación
- 6/6 pruebas unitarias de elegibilidad y temporización: aprobadas.
- Sintaxis TSX de `BrandIntro.tsx`: sin diagnósticos.
- MP4 mobile/desktop: FFprobe validó duración/códec y FFmpeg decodificó ambos sin errores.
- No se pudo completar prueba de navegador local: Chromium bloqueó la URL local (`ERR_BLOCKED_BY_ADMINISTRATOR`).
- No se completó el build de toda la aplicación: las dependencias de `node_modules` están incompletas en este entorno.

**No hay migración SQL para esta actualización.**
