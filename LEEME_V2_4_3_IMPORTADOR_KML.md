# Bien Amargos V2.4.3 — Importador KML de «Materos por el mundo»

## Qué contiene el KML que enviaste

`Materos por el Mundo.kml` (423 bytes) **no trae pines `<Placemark>`**. Trae un `<NetworkLink>` que apunta al mapa de Google My Maps con ID `1H7jBVTMTyRzpcZ4r8ycmM6yWTgofOHY`. No es posible extraer sus nombres o coordenadas sin obtener ese mapa desde Google. El importador de la aplicación ya apuntaba a ese ID.

## Qué se agregó en esta versión

- En **Ronda Admin → Materos por el mundo**, botón **Importar KML** para abrir un archivo `.kml`.
- Admite KML completo con lugares, nombres, coordenadas y descripciones.
- Si el archivo tiene únicamente el enlace al mapa conocido, intenta descargar sus datos desde Google My Maps (requiere que Google permita acceder al mapa/exportación).
- Sigue disponible el botón **Importar My Maps**, que realiza directamente esa descarga.
- La importación guarda los lugares en `materos_locations` sin borrar puntos existentes ni reemplazar datos editados por el administrador. Es repetible sin crear duplicados exactos.
- Ignora trazados y polígonos; importa sólo pines `Placemark` con `Point` y coordenadas válidas.
- Informa puntos encontrados, nuevos e ignorados. Si no hay puntos o Google bloquea el acceso, **muestra un error explícito**; no da una falsa confirmación de importación.

## Cómo usarlo

1. Hacé un backup de MySQL y de las fotos de producción.
2. Instalá el parche sobre **Bien Amargos V2.4.2**, o desplegá el ZIP completo si preferís ese método. No borres la carpeta persistente `uploads`.
3. Compilá el proyecto en Hostinger con Node.js 22 (`npm ci` y `npm run build`) y reiniciá la aplicación.
4. Entrá a **Ronda Admin → Materos por el mundo**.
5. Tocá **Importar KML**, seleccioná el archivo y comprobá el resultado. Como este archivo sólo contiene un enlace, el servidor intentará obtener los lugares desde Google.
6. Si el servidor indica que no puede acceder al mapa, obtené un **KML completo** siguiendo los pasos de abajo y subilo con el mismo botón.
7. Comprobá los pines en `https://bienamargos.com.ar/materos-por-el-mundo`.

### Obtener el KML completo en Google My Maps

1. Abrí el mapa original en Google My Maps: `https://www.google.com/maps/d/viewer?mid=1H7jBVTMTyRzpcZ4r8ycmM6yWTgofOHY`.
2. Menú de tres puntos (junto al nombre del mapa) → **Exportar a KML/KMZ**.
3. Seleccioná **Todo el mapa**.
4. Elegí **Exportar a KML en lugar de KMZ**.
5. **Desmarcá «Mantener los datos actualizados con un enlace de red»**. Es muy importante: si la dejás marcada, volverás a descargar un archivo de 423 bytes sin coordenadas.
6. Descargá y cargá ese `.kml` desde el administrador.

### Qué no hace

- No modifica los datos de Google My Maps: copia lugares hacia la base de tu tienda.
- No borra fotos, productos, variantes, stock ni pedidos.
- No importa fotos de los puntos desde Google ni resuelve automáticamente país/provincia cuando el KML no trae esa información. Esos campos se pueden completar en el panel.
- No despliega ni modifica tu Hostinger automáticamente.

## Compatibilidad y validación

- **Sin migración SQL**: utiliza la tabla existente `materos_locations`.
- Cambios de código: `server/routes/world.ts`, `server/lib/kmlImport.ts`, `src/pages/admin/AdminWorldMap.tsx`.
- Incluye pruebas unitarias del lector (`tests/kmlImport.test.ts`).
- 4 pruebas con Node.js 22 pasaron; sin errores de sintaxis TS/TSX en los archivos cambiados.
- **Pendiente**: ejecutar build integrado con dependencias, descargar el KML desde Google desde Hostinger, conectarse a MySQL real y validar los puntos en producción. Este entorno no permite acceder a Google My Maps ni a tu base de datos.

Si Google mantiene el mapa privado, la descarga automática puede fallar. En ese caso el KML completo exportado manualmente evita depender de la accesibilidad pública del mapa.
