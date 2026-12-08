# Bien Amargos V3.0.11 — Product Cards Refinement

## Actualización sobre V3.0.10
- Tarjetas de PC cuadradas 1:1, igual que las de celular. Se conserva la estructura premium, las acciones comerciales, los colores de marca y los estilos mobile existentes. En desktop se ajustan tipografía, separación vertical y grilla según el ancho del contenedor.
- El nuevo contexto `catalogDesktopSquare` se guarda en el JSON de la columna `image_contexts` existente, tanto para portadas como para las fotos de galerías y variantes. El backend acepta la nueva clave en su validación. No se necesitan nuevas tablas ni columnas.
- Prioridad: ajuste cuadrado PC explícito; ajuste mobile explícito; ajuste general personalizado; relleno centrado. La antigua clave `catalogDesktop` (4:3) se conserva y ya no gobierna las tarjetas. No se escribe ningún cambio masivo en MySQL. Si el ajuste heredado o elegido muestra la foto completa (contain) puede conservar márgenes; seleccioná Rellenar y centrar en el contexto PC si preferís llenar todo el marco. Las fotografías originales nunca se editan.
- Product Studio: cuatro pestañas, acciones para copiar mobile a PC o compartir el ajuste entre ambas tarjetas, restablecer el formato y deshacer la última operación. Vista previa de las dos tarjetas reales en Fotografías y Variantes, más el modal existente de cuatro contextos. Cuando PC hereda el ajuste mobile, las modificaciones mobile se reflejan en PC hasta que guardes un ajuste independiente. La copia a ambas tarjetas exige confirmación.
- Los ajustes se guardan pulsando Guardar producto; se mantienen los indicadores de cambios no guardados y de borrador local. No cambia el algoritmo de precios, stock, variantes, carrito o promociones.

## Instalación Hostinger
1. Hacer backup de la base de datos y del almacenamiento persistente de imágenes, conservar las variables reales de entorno.
2. Subir el ZIP a un entorno de prueba usando Node.js 22. No eliminar uploads ni ejecutar db:init o seed en la base de producción.
3. Ejecutar `npm ci` y `npm run build` y revisar logs. Iniciar con `npm start` (o el comando ya configurado en Hostinger).
4. Abrir catálogo en PC y móvil; revisar destacados, favoritos y variantes. En admin, editar un producto, probar el nuevo ajuste PC, guardar, recargar y comprobar que el encuadre persistió. Verificar checkout sin confirmar pedidos reales de prueba si no corresponde.
5. Si todo está bien, desplegar producción. Si hay un fallo, volver al ZIP V3.0.10 manteniendo MySQL y uploads. La clave antigua 4:3 permanece; evitar editar productos desde la versión antigua si querés conservar también la clave nueva (su validador no la conoce).

## QA ejecutada
- 29 pruebas unitarias seleccionadas, con Node 22 + resolución de imports TypeScript: aprobadas. Incluyen 8 pruebas nuevas de fallback, independencia, persistencia JSON, copias y galerías. También se ejecutaron las pruebas de precios, variantes, stock y encuadres anteriores.
- Transpilación sintáctica de 7 archivos TS/TSX modificados: correcta. No es typecheck semántico.
- Chromium: layout HTML aislado construido con clases y CSS de la tarjeta y fotos incluidas en el proyecto. Nueve resoluciones 320 / 375 / 390 / 430 / 768 / 1024 / 1280 / 1440 / 1920 px. Marcos 1:1, sin overflow de página, botones >=44 px. Capturas aisladas 320, 375, 390, 430 idénticas antes/después. Ver `QA_V3_0_11_VISUAL.json`. Prueba adicional de grilla de 780 px dentro de viewport 1440 y tema Yerbados correcta. No equivale a una prueba real del SPA.
- `npm ci --offline`: falló con ENOTCACHED (zustand). `npm run build`: falló porque no se instaló vite. No se pudo ejecutar build completo, e2e de Playwright de la SPA, pruebas de guardado real MySQL, Safari ni Chrome Android. Se agregó un caso e2e real para comprobar proporciones y fallback de encuadres; pendiente de ejecución con dependencias.
- Capturas externas: comparación antes/después del layout aislado; la captura del editor es una representación ilustrativa, no una captura del panel React en funcionamiento. Precios y encuadres de prueba, no datos de producción.

## Archivos modificados
- src/lib/imagePresentation.ts
- src/components/storefront/product-card.css
- src/components/admin/ProductPhotoCrop.tsx
- src/pages/admin/AdminProductEditor.tsx
- server/routes/admin.ts (solo ampliación de validación de JSON de encuadres)
- tests/catalogCropV310.test.ts (expectativas del contexto nuevo)
- tests/catalogCropV311.test.ts (nuevo)
- tests/e2e/storefront.spec.ts
- package.json / package-lock.json (versión)
- 00_LEER_PRIMERO_V3_0_11.md / QA_V3_0_11_VISUAL.json (nuevos)

No se actualizaron las dependencias ni se alteraron los esquemas SQL, las fotos, los pedidos, los clientes, las reseñas, el mapa, Yerbin ni los banners.
