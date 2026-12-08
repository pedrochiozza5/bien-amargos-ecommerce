# Bien Amargos V3.0.6 — Reseñas de clientes
- Carrusel flex: una tarjeta por ancho en móvil, dos en tablet, tres en desktop.
- Formulario público en Bien Amargos, incluida portada sin reseñas. Nombre público, ciudad opcional, estrellas, comentario y consentimiento.
- POST /api/reviews valida datos, limita solicitudes, usa honeypot y comprueba duplicados recientes; las opiniones se guardan con active=0. No verifica pedidos.
- Admin /admin/resenas: moderación, orden y eliminación. No crea ni modifica el texto o la puntuación de clientes.
- Sin migración nueva: reutiliza community_reviews de V3.0.5. Mantener MySQL y almacenamiento persistente. Si la tabla no existe, ejecutar V3_0_5_REVIEWS.sql.
- Hostinger: conservar variables de entorno, respaldar datos, instalar con npm ci, compilar con npm run build y desplegar con Node 22.
- Verificar en staging: envío como visitante, consulta pendientes, aprobación, aparición en portada y navegación táctil en Safari móvil. No cargar testimonios inventados.
- QA: sintaxis TypeScript y prueba de medidas CSS aisladas en Chromium; no equivalen a compilación integral ni pruebas con MySQL real.
