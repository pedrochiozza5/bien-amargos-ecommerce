# Bien Amargos V3.0.9 — Premium Product Cards

Base: ZIP V3.0.8 Corrección Reseñas. Actualización de frontend. No hay cambios en MySQL, backend, pedidos, reseñas, clientes, archivos de uploads ni checkout.

## Publicación en Hostinger
1. Guardar la versión actualmente desplegada, las variables de entorno y respaldar MySQL y el almacenamiento persistente.
2. Subir el ZIP completo a un despliegue de prueba Node.js 22. Conservar las variables de entorno actuales, incluido el directorio persistente de uploads.
3. Ejecutar `npm ci`, `npm run typecheck:web`, `npm test` y `npm run build`. Usar `npm start` como antes.
4. Comprobar catálogo, destacados, favoritos, búsqueda en catálogo, ofertas, variantes, carrito y Product Studio en ambas marcas; confirmar que las fotos se encuadran correctamente. Probar en Safari iPhone y Chrome Android. No usar `db:init`, `db:seed` ni migrar SQL para esta mejora.
5. Si las pruebas pasan, publicar en producción. Si hay un problema, volver al ZIP V3.0.8 con la misma configuración y almacenamiento. No revertir la base de datos ni borrar uploads para este rollback de frontend.

## Cambios
- `src/components/storefront/ProductCard.tsx` y `product-card.css`: tarjeta reutilizable, nombre arriba, categoría, imagen en marco, segundo medio al hover cuando existe, stock, variantes, favoritos, precios, CTA e indicadores accesibles. Estilos propios por marca. Sin modificar la fuente de precio del backend. Dos variantes visibles en tarjetas anchas; en estrechas se presenta una y el acceso a las demás. Los productos de variantes sin selección válida llevan a la ficha; los que sí tienen selección válida se agregan directamente. El feedback de compra verifica que aumentó la cantidad local antes de indicar éxito.
- `src/lib/productCardPresentation.ts`: reglas de presentación e intención de compra, reutilizando la lógica de precios y stock existente.
- `src/components/storefront/FeaturedCarousel.tsx`: flechas, anchos explícitos y skeleton compartido; se conserva Embla, con su ajuste de desplazamiento y soporte de movimiento reducido.
- `src/pages/store/CatalogPage.tsx`: grilla de 1/2/3/4/5 columnas según resolución, incluye filtros de favoritos, búsqueda y categorías existentes.
- `src/pages/admin/AdminProductEditor.tsx`, `src/components/admin/ProductPhotoCrop.tsx`: tarjeta real en modo de solo lectura para desktop/mobile y comprobación del encuadre en ambos formatos. Se conserva el contrato de encuadre `catalog` compartido; no se modifican los valores almacenados. Las fotografías verticales configuradas como contain se muestran completas, con margen neutro. Para llenar el marco, revisar el encuadre en Product Studio.
- `src/styles.css`: se retiran estilos exclusivos de la tarjeta anterior. Se mantiene el estilo de descuento compartido por otras vistas.
- `tests/productCardPresentation.test.ts`: seis pruebas nuevas.
- `package.json` / `package-lock.json`: versión 3.0.9, mismas dependencias.

El buscador rápido del encabezado conserva su formato compacto; la búsqueda en catálogo utiliza la nueva tarjeta. No se agregan secciones comerciales inexistentes en la base (p. ej. un módulo nuevo de relacionados).

## QA
- 7 archivos TS/TSX modificados/nuevos: transpileModule sin diagnósticos de sintaxis. Esto no sustituye typecheck ni build.
- 15 pruebas aisladas ejecutadas con node:test tras transpilar las fuentes con TypeScript: 6 de card, 5 de catalogPresentation y 4 de encuadre/galería, todas aprobadas.
- Chromium: fixture HTML independiente que utiliza la hoja CSS nueva, con fotografías reales empaquetadas y datos de ejemplo. 320, 375, 390, 430, 768, 1024, 1440 y 1920 px. Sin desborde de documento/precio/footer/opciones y CTA de al menos 44 px. Ver `QA_V3_0_9_LAYOUT.json`. Las capturas externas son de dicho fixture, no del sistema React en funcionamiento.
- Pendiente: instalación completa (npm ci --offline falló ENOTCACHED para zustand), typecheck global, build de producción, interacción React real, Embla, Safari, backend/MySQL y validación con productos reales de producción. No se certifica el despliegue hasta realizar estas pruebas.
