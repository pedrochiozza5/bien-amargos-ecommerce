# Bien Amargos / Bien Yerbados V2.2 — Product Studio Pro

## Objetivo

La foto que el administrador ajusta debe representarse con las mismas reglas de encuadre en la tienda. La V2.1 aplicaba zoom configurado sobre un marco cuadrado a galerías de proporciones variables. En V2.2 el encuadre se vincula explícitamente al destino.

## Cambios implementados

- Contrato único de presentación: `src/lib/imagePresentation.ts` (normalización, validación y resolución de contextos).
- Nuevos contextos por asociación: `catalog` (1:1), `detailDesktop` (4:3) y `detailMobile` (1:1).
- Ajuste de imagen con arrastre, zoom, modos, copia y reinicio por destino (`ProductPhotoCrop.tsx`).
- El marco del editor y el de la galería reutilizan `ProductImage`; se simplificó la transformación, eliminando traslaciones adicionales que amplificaban recortes.
- La galería pública usa fotogramas definidos por proporción, no un alto dependiente de `svh`, y una configuración por imagen para cada viewport.
- Se reemplazó el preview lateral siempre abierto por **Ver resultado en tienda**, una ventana ampliada con tarjeta de catálogo, galería desktop y galería mobile. Los datos son los cambios no guardados del editor.
- La selección inicial de variante respeta `defaultVariantSku`; sin variante inicial en un producto multiopción, catálogo y ficha muestran el producto general y requieren elección antes de comprar.
- Se removió el sticky adicional del encabezado del editor para no solapar la barra de administración.
- La persistencia guarda `image_contexts` en **products, product_variants, product_images y product_variant_images**.

## Compatibilidad con fotografías existentes

- No se modifica, recorta, borra ni recomprime el archivo original.
- La configuración de catálogo heredada de V2.1 sigue visible en catálogo.
- Las galerías de ficha sin configuración específica utilizan `contain` centrado, zoom 1. Esto evita que un zoom previo pensado para 1:1 destroce el encuadre horizontal.
- Los ajustes personalizados se guardan en JSON por asociación y contexto; una misma fotografía puede aparecer en productos distintos sin copiarse ni compartir indebidamente metadatos.
- Los contextos vacíos son válidos y se consideran ajustes automáticos seguros.

## Despliegue Hostinger (staging primero)

1. Respaldá **MySQL**, imágenes del directorio persistente (`UPLOAD_DIR` o el directorio usado por el servidor), archivos y `.env` en un lugar privado. Comprobá que el respaldo pueda restaurarse.
2. Descomprimí la V2.2 en un directorio de prueba. No reemplaces `uploads`, `.env` ni la base en producción.
3. Mantené las variables reales en las variables de entorno de Hostinger o el `.env` **del servidor**, nunca en archivos públicos ni en el ZIP.
4. `npm ci` (Node >=22); luego `npm run build`.
5. Aplicá sobre **copia de MySQL** `database/migrations/V2_2_IMAGE_CONTEXTS.sql`. Es reejecutable y sólo agrega cuatro columnas `TEXT NULL`. El servidor también puede completarlas con `ensureV9Schema()` al iniciar, si tiene permisos `ALTER TABLE`. No necesitás ejecutar ambas rutas si la estructura ya existe.
6. Ejecutá `npm start` y verificá `/api/health`.
7. Desde Admin → Productos cargá el Mate Indio, ajustá catálogo, ficha PC y ficha celular por separado, guardá y recargá; verificá la ficha pública, catálogo, destacados y un producto con tres variantes.
8. Probá carrito/WhatsApp, navegación móvil y permisos administrativos. Si falla, no publiques. Volvé al release anterior y revisá la DB/restauración según corresponda.

**No ejecutes** `db:seed` en producción. Los scripts de base no deben ejecutarse contra una base ajena por error.

## Pruebas / estado de entrega

- `node --experimental-strip-types --test tests/*.test.ts` → **24/24**.
- Parseo estático de **91 archivos TS/TSX** → sin errores de sintaxis.
- Comparación estática de parámetros SQL INSERT/UPDATE de las 4 tablas → 6 consultas, todos los conteos coinciden.
- `npm ci --offline` no pudo completarse: falta el paquete `zustand` en caché; el entorno carece de DNS hacia npmjs.org.
- **No verificado aquí:** build completo React/Vite, pruebas visuales Playwright, integración MySQL real, instalación Hostinger y flujos táctiles en dispositivos físicos.

## Límites conocidos

- La vista previa usa los componentes reales de tarjeta y galería, con los mismos encuadres y proporciones. La composición completa de la ficha (secciones auxiliares, tipografías según ancho exacto y controles externos) puede diferir del navegador público. Para aprobar una publicación es necesario abrir la ficha real en las resoluciones de prueba.
- Las fotografías históricas que tuvieron un zoom deliberadamente alto para la ficha necesitarán reajustarse explícitamente en el contexto de ficha. En ausencia de esa configuración se privilegia mostrar el producto completo.
- El modelo no implementa gestos de pinza; sí arrastre táctil y slider de zoom.

## Recuperación

El cambio de DB es aditivo; para volver al código de V2.1 suele alcanzar con restaurar el release anterior manteniendo las columnas nuevas sin uso. Si hubo modificaciones de contenido después del respaldo, no restaures ciegamente la base antigua porque podrías perder pedidos. Evaluá diffs y backups antes.
