# Informe técnico — Bien Amargos V2.1 Product Studio

**Origen:** código de Bien Amargos V2.0 Premium Mobile incluido en la conversación. **Fecha:** 11/11/2026. **Alcance:** mejoras reales de código, no cambios de la web publicada.

## Diagnóstico técnico

En V2 el editor usaba 7 pestañas y un drawer para variantes. Una portada podía ajustarse con sliders, pero no arrastrarse como las categorías. Las fotos secundarias sólo persistían URL, orden y alt. Las tarjetas podían limitar zoom a 1.03 aunque el admin permitía más. El orden de variantes funcionaba como criterio visual implícito. El listado de productos disponía de búsqueda y filtro básico de imágenes.

## Cambios entregados

1. Rediseño incremental: cuatro etapas, ajustes avanzados agrupados, navegación táctil y vista previa actualizable.
2. `ProductPhotoCrop.tsx`: editor táctil con ajuste por imagen; misma imagen real de tienda que el cliente ve.
3. `AdminVariantGallery.tsx`: portadas, metadatos, ajustes individuales, orden y texto alternativo por galería.
4. `AdminProductEditor.tsx`: nuevo flujo, conservación de portadas anteriores, creación/duplicado de variantes y variante inicial.
5. `server/db.ts`, `database/schema.sql` y migración: columnas aditivas seguras.
6. `server/routes/admin.ts` y `server/routes/catalog.ts`: validaciones y persistencia de datos de encuadre + variante inicial.
7. `ProductImage.tsx`, `ProductGallery.tsx`, `ProductPage.tsx`, `ProductCard.tsx`, `productMedia.ts`: lectura de metadatos, preview de foto específica y corrección de precio heredado.
8. `AdminProducts.tsx`: filtros adicionales.

## Pruebas realizadas

20/20 tests con Node 22 (`--experimental-strip-types`). Parseo de 92 archivos TypeScript/TSX sin errores de sintaxis. Se verificaron 28 parámetros del INSERT de producto, 29 del UPDATE, 20 del UPDATE de variante y 19 del INSERT de variante.

**Limitación importante:** no hubo dependencias de React/Vite instaladas ni MySQL disponible; no se pudo compilar, validar con TypeScript completo, correr Playwright, navegar el administrador ni comprobar cambios en un Hostinger real. En consecuencia, esta V2.1 debe pasar un ciclo de instalación y QA en staging antes de ser promovida a producción.

## Pendientes / recomendaciones

- Validar el foco y la navegación por teclado de la biblioteca de multimedia abierta desde el drawer de variante.
- Validar encuadre real en Safari iOS y Chrome Android; confirmar gesto de arrastre con zoom 1.0 y 1.8.
- Probar historial de pedidos frente a archivado de variantes antiguas.
- Completar autosalvado seguro, gestión multiusuario, duplicados por contenido y preview completo de ficha de producto en una siguiente etapa.
- Revisar el catálogo publicado que tiene fotografías experimentales, nombres de prueba y descuentos inusuales; no se cambiaron esos registros.
