# Bien Amargos V2.3.3 — Ajuste de intro en PC

## Qué pasaba
El MP4 de escritorio de V2.3.2 era una adaptación de una toma vertical con franjas borrosas y un encuadre visualmente desproporcionado. No era material cinematográfico horizontal real.

## Corrección aplicada
- Se conserva como fuente la toma vertical real `/intro/mate-cebandose-mobile.mp4` para móvil y PC.
- En PC (>=768 px) la intro presenta un fondo verde oscuro editorial, título grande a la izquierda y video vertical a la derecha en un marco intencional. Sin barras negras, fondos borrosos ni agrandamiento excesivo.
- Texto y portada del celular conservan su diseño previo.
- El archivo desktop antiguo puede permanecer por compatibilidad pero ya no se utiliza por el reproductor.
- Si el video falla en el navegador, se muestra su póster en el marco (no cierra antes de tiempo).
- Se conserva la intro una vez por sesión, cierre automático y «Saltar intro». Clave de sesión V2.3.3.

## Despliegue seguro Hostinger
1. **No borres la carpeta de uploads** ni reinicialices MySQL. Realizá respaldo de archivos y base.
2. Instalá en staging. Con Node.js 22 ejecutá `npm ci` y `npm run build`. No hay nueva migración SQL.
3. Confirmá que el video `/intro/mate-cebandose-mobile.mp4` sea público, responda HTTP 200 y se reproduzca.
4. Probá desktop 1366x768 y 1920x1080, y móvil 390x844.
5. Forzá la intro con `/?probar-intro=1`. No aparece en Bien Yerbados.

## Pruebas
Pruebas de elegibilidad, fuente multimedia y tiempos en `tests/intro.test.ts`. El layout fue revisado con vista previa estática usando Chromium en la medida en que estuvo disponible.
La compilación de Vite y las pruebas integradas requieren las dependencias instaladas en Node.js y un servidor web.

**Nota:** el video original fue filmado verticalmente. Para una portada audiovisual verdaderamente panorámica sin recortar ni inventar imagen alrededor, haría falta grabar una toma horizontal adicional. Esta versión opta por un diseño editorial que respeta el encuadre real.
