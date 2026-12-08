# V3.0.5 — Reseñas administrables
Base: V3.0.4. Solo Bien Amargos. Se eliminaron las reseñas ilustrativas codificadas: no se publica ninguna reseña hasta que el administrador cargue una opinión real y la habilite. No se añade etiqueta de compra verificada porque no existe vinculación con pedidos.

## Hostinger
1. Respaldar la base actual, variables de entorno y almacenamiento persistente de uploads.
2. Abrir phpMyAdmin, seleccionar la base existente e importar `database/migrations/V3_0_5_REVIEWS.sql`. Crea únicamente la tabla `community_reviews` si no existe. No ejecutar la inicialización general ni volver a aplicar las migraciones anteriores.
3. Desplegar el ZIP completo mediante Node.js 22, conservar configuración y almacenamiento. `npm ci`, `npm run build`, reiniciar la aplicación (o el build automático habitual de Hostinger).
4. Entrar en `/admin/resenas` → Nueva reseña. Completar nombre público autorizado, ciudad opcional, valoración, comentario y orden. Marcar Publicar y guardar. El carrusel solo se muestra con opiniones activas; el máximo visible son 60, ordenadas por orden ascendente e ID descendente.
5. Probar edición, publicación, ocultación y eliminación. Comprobar la portada desde móvil y escritorio. Solo administradores con permiso de contenido y acceso a Bien Amargos pueden gestionar las reseñas. No se agregó formulario público de envío ni se verifican compras automáticamente.

El código fuente supera la revisión de sintaxis TypeScript. Las dependencias no están instaladas de forma completa en este entorno; no se pudo ejecutar un build, Playwright ni las consultas sobre MySQL real. Se incluyen pruebas Playwright para ejecutarlas con dependencias instaladas. En caso de rollback, desplegar V3.0.3 (sin testimonios de ejemplo); la nueva tabla puede quedar intacta. No borrar datos.
