# V3.0.10 — Corrección de fotografías y encuadre independiente

Base: V3.0.9 Premium Product Cards. Se mantienen sus tarjetas, precios, variantes, colores y botones.

## Cambio
- Las tarjetas de PC/tablet (desde 768px) usan marco 4:3 y encuadre inicial centrado `cover`, a 100%, sin heredar el zoom cuadrado anterior. Celular sigue 1:1 y conserva `catalog` y sus valores históricos.
- Nuevo contexto `catalogDesktop` en el JSON `image_contexts` existente. El esquema de validación del backend ya acepta ese contexto para productos, variantes y fotos adicionales. No se añaden columnas ni tablas.
- Product Studio: Fotografías → Acomodá la fotografía → Tarjeta PC · 4:3 / Tarjeta celular · 1:1 / Ficha PC / Ficha celular. Ajustes independientes, zoom, posición y arrastre proporcional al espacio real de la imagen. Botón Rellenar y centrar. El ajuste de fotos de galería tiene un panel ancho. Guardar el producto al terminar.
- Las tarjetas reales y su previsualización utilizan el mismo contexto y la misma relación de aspecto; las fotos secundarias respetan su propio encuadre.
- Para fotos cuadradas o verticales, rellenar un marco rectangular recorta una parte de la imagen; se puede desplazar el encuadre, o elegir Mostrar completa si se prioriza no recortar. No se editan los archivos originales.

## Hostinger
Respaldar MySQL y almacenamiento persistente; conservar `.env` y uploads. Desplegar el ZIP completo, instalar dependencias con `npm ci`, compilar `npm run build`, reiniciar con el procedimiento habitual de Hostinger (Node 22). No ejecutar inicialización de base. No hay SQL nuevo. Probar en staging; para rollback desplegar el ZIP V3.0.9 (preferentemente sin guardar productos desde esa versión, que no conoce el nuevo contexto).

## QA
16 pruebas unitarias de encuadres, variantes y precios ejecutadas con Node 22 y un resolver local de imports TS, todas aprobadas. Sintaxis de siete archivos TS/TSX validada mediante TypeScript transpileModule. Marco aislado probado en Chromium en 320, 375, 390, 430, 768, 1024, 1440 y 1920 px (ver JSON); no se verificó la aplicación React completa. `npm ci --offline` falló porque faltaban dependencias en caché. Pendiente: build completo, guardar y recargar encuadre desde el admin con MySQL y revisar imágenes reales subidas en producción, incluido Safari iPhone.
