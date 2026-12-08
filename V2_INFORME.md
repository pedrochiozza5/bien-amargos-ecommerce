# Bien Amargos / Bien Yerbados · V2.0 Premium Mobile
**Base del proyecto:** `bienamargos-v11.3.2-HOSTINGER-SOURCE-VALIDADO` (13/10/2026).
**Contexto visual:** 14 capturas de iPhone del 11/11/2026, enviadas por el propietario.
**Tipo de entrega:** código fuente para prueba en staging; no se modificó la tienda de producción ni su base de datos.

## Diagnóstico visual a partir de las capturas

| Evidencia de mobile | Intervención V2 |
|---|---|
| El menú abierto deja ver el pie de página y la navegación inferior detrás | Oscurecimiento del fondo, bloqueo de scroll y ocultación del dock mientras está abierto |
| El catálogo emplea demasiado alto de pantalla antes de presentar productos | Encabezado y barra de herramientas condensados; búsqueda y botón de filtros en una fila; dos columnas desde 320 px |
| Los controles de orden/stock aparecen apilados y ocupan gran altura | Panel inferior móvil con ordenar, solo disponibles y favoritos; accesible con Escape y teclado |
| La galería de producto desplaza el precio y las opciones mucho más abajo de la pantalla | Altura de galería limitada en mobile con fotos y miniaturas intactas |
| Producto con variantes: tarjeta indica $10.400, ficha indica $1.010 y descuento extremo | Precio inicial «Desde» calculado sobre variantes disponibles; comparación de descuentos solo con precio anterior de la misma variante |
| Bot flotante tapa productos y parte de la interfaz | Ayudante reducido en inicio y retirado de las pantallas de catálogo, producto y compra, preservado en la portada |
| El botón fijo del checkout puede interferir con campos del formulario | Se oculta al enfocar los campos y respeta safe-area inferior |
| La portada intercala bloques largos de marca antes de mostrar productos | Destacados y categorías pasan a preceder la narrativa editorial |

**Contenido problemático identificado, no editado automáticamente:** La categoría «Mates» muestra un logo de **Puntto Sushi**; el producto «Mate Scaloneta» aparece con una fotografía de cableado/servidores; hay opciones llamadas «Pedro prueba copia» y «pedro» y descuentos extremos (-79%, -98%). Es necesario revisar las fotografías y los precios reales desde el administrador. Estos registros proceden del catálogo / base, no de una constante en el frontend. No se cambiaron precios ni imágenes para evitar afectar publicaciones reales.

## Cambios de código efectuados

- `src/pages/store/CatalogPage.tsx`: catálogo responsive mobile-first, filtros inferiores, estados sin resultados, favoritos, búsqueda visible y recorte de espacio vertical.
- `src/components/storefront/Header.tsx`: menú móvil con backdrop y scroll lock, favoritos en el menú, dock oculto cuando el menú está abierto.
- `src/pages/store/ProductPage.tsx`: precio «Desde» sin descuento ficticio antes de seleccionar variante, acceso a favorito, llamada a opciones si el usuario intenta agregar sin elegir, corrección de agotado con todas las variantes sin stock.
- `src/components/storefront/ProductCard.tsx`: precio de variantes consistente con ficha, botón favorito, selector de color con actualización de precio solo tras interacción.
- `src/lib/catalogPresentation.ts`: política compartida y testeable de precio/promoción/disponibilidad.
- `src/store/favorites.ts`: favoritos persistidos localmente por navegador, sin recolectar datos de clientes.
- `src/pages/store/CheckoutPage.tsx`: CTA sensible al teclado, mejora tipográfica, guardado temporal del enlace de confirmación para poder recuperarlo tras refrescar la página dentro de la reserva.
- `src/pages/store/BrandHome.tsx`, `FeaturedCarousel.tsx` y `EditorialFeature.tsx`: jerarquía de portada y tamaños mobile.
- `src/App.tsx`, `src/styles.css`: ayudante no obstructivo, estilos de catálogo y ficha, accesibilidad táctil, safe areas y respeto por movimiento reducido.
- `server/routes/catalog.ts`: la respuesta del listado ya no descarta el indicador de que existen variantes si todas están inactivas; evita botones de agregado inválido.
- `server/routes/orders.ts`: validación más estricta de WhatsApp, normalización de campos y limitación de creación de pedidos a 6 por minuto por cliente/IP bajo la política del plugin de rate-limit.
- `server/index.ts`: requiere `JWT_SECRET` de 32+ caracteres en producción para evitar el secreto de desarrollo estático; versión actualizada en `/api/health`.
- `index.html`: `viewport-fit=cover` para safe areas.
- `tests/catalogPresentation.test.ts`, `tests/e2e/storefront.spec.ts`: cobertura de precio/stock y nuevas pruebas de UX en móvil.
- `.env.example`: variables de entorno con valores ficticios, sin credenciales reales.

## Validaciones realizadas

| Prueba | Resultado |
|---|---|
| Suite de unit tests de carrito/media/precio/stock/WhatsApp (`node --experimental-strip-types --test ...`) | **17/17 OK** |
| Parseo de TS/TSX con TypeScript sobre src/, server/, scripts/ y tests/ | **90 archivos, 0 errores de sintaxis** |
| Typecheck estricto aislado de `catalogPresentation.ts` y `types.ts` | **OK** |
| `npm ci`, `npm run build` y `npm run test:e2e` | **No completados aquí:** sin conexión DNS a registry.npmjs.org; faltan dependencias npm |
| Auditoría con capturas de navegador tras cambios | **Pendiente:** precisa instalar dependencias y ejecutar Playwright |
| Prueba contra MySQL real / integración en Hostinger | **No realizada:** no se conectó ni modificó producción |
| Lighthouse / Core Web Vitals | **No medidos** |

No declarar las pruebas pendientes como aprobadas. El ZIP se entrega para compilación y QA final **en staging antes del pase a producción**.

## Contenido que falta verificar manualmente en el administrador

1. Reemplazar la imagen de «Mates» que muestra Puntto Sushi.
2. Cargar fotografías reales para «Mate Scaloneta» y demás productos de prueba.
3. Revisar precios/variantes experimentales (ej. $1.010 vs. $10.400) y promociones por encima de 80%.
4. Confirmar stock de cada variante activa y que los colores sean descriptivos para compradores.
5. Revisar imágenes móviles de banners configurables y descripciones de combos.

Archivo opcional **`V2_AUDITORIA_CONTENIDO.sql`**: solo SELECTs. No altera datos, ni corrige automáticamente contenidos.

## Despliegue Hostinger y rollback

1. Guardar backup SQL completo y copia externa de `uploads/` persistentes; respaldar código V11.3.2.
2. Crear staging Node 22 y, si se necesitan pruebas reales, usar una copia aislada de MySQL (jamás la producción para compras de prueba).
3. Configurar variables de `.env.example` **desde el panel seguro**, conservar `UPLOAD_DIR` actual. Definir `JWT_SECRET` robusto (32+ caracteres). Los accesos existentes dependen de este secreto: cambiarlo cierra sesiones actuales.
4. `npm ci`, `npm run build`, y ejecutar `npm run test`, `npm run typecheck:web`, `npm run test:e2e` si está disponible Chromium.
5. Arrancar desde `server.js`, verificar `/api/health`, marcas, acceso al panel, subida de fotos, carrito, variantes, stock, WhatsApp y expiración de reservas.
6. Probar en 320, 360, 375, 390, 430, 768, 1024 y 1440 px. Probar con teclado, modo movimiento reducido y red lenta.
7. Tras aprobación, publicar sin ejecutar `db:seed`, sin DROP/TRUNCATE ni sobreescritura de la carpeta persistente de imágenes.
8. Si la nueva versión falla, restaurar el release anterior y conservar DB/uploads actuales (no existe nueva migración estructural V2 que requiera revertirse).

## Límites de esta intervención

La implementación cubre una **primera evolución funcional mobile-first** y controles de integridad identificados. No constituye una certificación de seguridad ni una reescritura de todos los módulos del panel administrador. Las funciones del administrador se conservaron, pero no se realizaron pruebas funcionales de sus operaciones CRUD contra una base real. Tampoco se certificó cumplimiento WCAG AA ni mejoras cuantitativas de rendimiento; esos resultados requieren navegación instrumentada en un entorno de prueba.
