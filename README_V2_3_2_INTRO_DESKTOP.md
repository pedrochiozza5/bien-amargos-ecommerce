# Bien Amargos V2.3.2 — Intro desktop con recuperación automática

## Qué se modificó

- En PC, la intro intenta reproducir `/intro/mate-cebandose-desktop.mp4`.
- Si el archivo falla o no inicia en aproximadamente 2,3 segundos, prueba automáticamente `/intro/mate-cebandose-mobile.mp4` adaptado a la pantalla de escritorio con imagen completa y fondo horizontal.
- Si ninguno de los videos puede reproducirse, mantiene el póster con el logo, sin cerrar la intro inmediatamente.
- Reintento de reproducción al evento `canplay`, con manejo de errores y seguridad contra promesas antiguas que se cancelan al cambiar de video.
- Nueva clave de sesión V2.3.2: permite probar una vez al instalar la actualización.
- `/?probar-intro=1` fuerza la intro en una prueba explícita, incluso si la preferencia local de movimiento reducido o ahorro de datos normalmente la omitiría. La visita común sigue respetando esas preferencias.
- **El video móvil, textos y estilo de mobile no se modificaron.**

## Cómo publicar en Hostinger

1. Guardar respaldo de archivos, imágenes y MySQL. Implementar primero en staging.
2. Ejecutar `npm ci` y `npm run build` con Node.js 22.
3. Comprobar que los cuatro archivos `public/intro/*` queden copiados en `dist/client/intro/` al compilar.
4. Asegurar que ambos MP4 respondan HTTP 200 y `Content-Type: video/mp4`:
   - `https://bienamargos.com.ar/intro/mate-cebandose-desktop.mp4`
   - `https://bienamargos.com.ar/intro/mate-cebandose-mobile.mp4`
5. Probar en PC con `https://bienamargos.com.ar/?probar-intro=1`, preferentemente en una ventana incógnita. Verificar también una segunda visita sin el parámetro (debe omitir intro por sesión).
6. Probar iPhone/Android y comprobar que se mantenga la intro anterior.
7. Si el MP4 de escritorio no abre directamente en PC, el problema es la entrega del archivo en Hostinger/CDN/caché; esta versión utiliza el MP4 mobile de respaldo mientras se resuelve esa publicación.

**No requiere actualizar MySQL.** No modifica catálogo, clientes, pedidos ni el panel administrativo.

## Validación ejecutada en este entorno

- 8/8 pruebas unitarias de elegibilidad, selección de fuentes y temporización aprobaron.
- Sintaxis de los archivos TS/TSX modificados validada.
- Los MP4 de escritorio y mobile son H.264 y sus datos de video se decodifican con FFmpeg.
- No se pudo inspeccionar el HTTP real de Hostinger ni completar un build de Vite por falta de `node_modules`; la prueba en navegador de producción sigue pendiente.
