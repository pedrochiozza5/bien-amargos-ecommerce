# Bien Amargos / Bien Yerbados V3.0.14.1 — Eliminar productos de forma segura

**Base:** V3.0.14 — Push & PWA Admin. No elimina ni modifica el Centro de Notificaciones ni las claves VAPID.

## Qué cambia

- En **Ronda Admin → Productos**, hay un botón **Eliminar** junto a cada producto, tanto en PC como en celular.
- Al pulsarlo se abre un cuadro de confirmación. Para evitar errores, exige escribir el nombre exacto del producto.
- Al confirmar se realiza **eliminación lógica y reversible**: `products.active=0` y `products.deleted_at=NOW()`. Desaparece del catálogo público y de la lista habitual.
- Se incorpora la pestaña **Papelera** en el administrador, con botón **Restaurar**.
- Se conserva el estado anterior (`products.deleted_was_active`) para restaurar correctamente productos previamente publicados y borradores.
- No se borran imágenes, variantes, SKU, stock, historial de movimientos, reseñas ni pedidos. No se hacen `DELETE FROM products`.
- Roles: managers/superadmins con `products.archive`; operarios sin permiso no ven las acciones. Se comprueba marca/permiso también en el backend.
- Auditoría: `product.delete` y `product.restore`.

**Importante:** el SKU y slug del producto eliminado continúan reservados, porque el registro sigue existiendo y se puede recuperar. **No hay eliminación física definitiva** en esta versión.

## Instalación recomendada en Hostinger

1. Respaldar MySQL, `uploads` y el código actual.
2. Seleccionar la base de datos de la tienda en phpMyAdmin e importar `BIEN_AMARGOS_V3_0_14_1_PAPELERA_PRODUCTOS.sql` (o `database/migrations/V3_0_14_1_PRODUCTS_TRASH.sql`). **No usar db:init/db:seed**.
3. Sobre la **V3.0.14**, copiar los archivos del parche manteniendo su ubicación. Si se utiliza el ZIP completo, conservar `.env`, variables de entorno y `uploads` de producción.
4. Ejecutar `npm ci` y `npm run build` en el entorno de despliegue habitual y reiniciar la aplicación Node.js.
5. Volver a entrar a **Ronda Admin → Productos** y hacer `Ctrl+F5` en PC.
6. Probar con un producto de prueba: Eliminar, verificar que deja de aparecer en catálogo, entrar a Papelera, Restaurar, comprobar que vuelve con su visibilidad original.

## Validaciones y limitaciones

- SQL aditivo, idempotente y sin cambios a filas existentes: solo añade las columnas `deleted_at` y `deleted_was_active` a `products` si faltan.
- La tienda pública ya usa `p.active=1`. Por tanto, archivar (`active=0`) oculta el producto sin modificar todos los endpoints públicos.
- Las asociaciones de marketing o estadísticas quedan preservadas mientras se encuentre en Papelera.
- Las fotos almacenadas en `uploads` y la biblioteca multimedia no se borran.
- Los pedidos ya realizados conservan sus productos y movimientos.
- Se deshabilita actualizar un producto eliminado. La acción de restaurar requiere permisos de archivo.

**QA:** comprobación de sintaxis TypeScript/TSX, controles estáticos de integridad del flujo, coherencia del SQL y revisión del ZIP. No hubo conexión real a MySQL/Hostinger, ni build completo: `npm ci --offline` falló al faltar el paquete `zustand`. La instalación requiere validación de extremo a extremo en staging.
