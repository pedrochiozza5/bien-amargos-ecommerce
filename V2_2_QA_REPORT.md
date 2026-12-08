# V2.2 · Evidencia de validación

- Tests Node, ejecutados sobre la fuente: **24/24** aprobados.
- Análisis sintáctico con TypeScript instalado globalmente: **91 TS/TSX**, sin errores de parseo.
- SQL de escritura en rutas administrativas: **6 consultas** verificadas, misma cantidad de `?` y elementos de parámetros.
- Migración: **4 tablas**, sólo `ADD COLUMN` con comprobaciones `information_schema`.
- `npm ci --offline`: **no disponible** (faltan paquetes en la caché). DNS de `registry.npmjs.org` inaccesible. No se pudo compilar Vite ni hacer typecheck completo con dependencias, Playwright, MySQL ni pruebas en iPhone/Hostinger.

Para aprobar producción hay que ejecutar sobre staging `npm ci && npm run build && npm test`, confirmar `GET /api/health`, probar carga/edición de Mate Indio en 390 y 1440px, imágenes por variante, persistencia tras recarga, carrito y WhatsApp. Las capturas aportadas se usaron para el diagnóstico; **no existe una comparación de píxeles validada en navegador**.
