# V4.2 — MiCorreo (fase inicial)
Fuente: manual API MiCorreo 18/05/2026, páginas 1–2, 6–11, 16–17. Se añade cliente HTTPS con Basic Auth /token, Bearer, cotización /rates, agencias /agencies y seguimiento /shipping/tracking GET con cuerpo JSON usando node:https. No se registra cuenta ni importa pedido automáticamente.
## Configuración
En Hostinger de staging: MICORREO_ENABLED=true, MICORREO_MODE=test, MICORREO_API_USER, MICORREO_API_PASSWORD, MICORREO_CUSTOMER_ID (con ceros iniciales), MICORREO_ORIGIN_CP. Solicitar credenciales al Correo por ambiente. Customer ID se obtiene mediante /users/validate con cuenta existente y token; no guardar contraseña de usuario MiCorreo en este módulo. Nunca exponer claves en frontend ni GitHub.
## Uso
Administrador > Configuración > Envíos y retiros: verificar autenticación y consultar tarifa de un paquete manualmente, sin modificar fichas de productos. No es una cotización de checkout. No hay valores ficticios en rutas. El proveedor puede devolver error HTTP 200; se valida estructura. Seguimiento requiere un shippingId real; el endpoint se limita al administrador global. No se publican datos ni se muestran firmas.
## Pendientes
Validar contratos en TEST, incluido formato del tracking GET y respuestas reales. El import devuelve createdAt, no tracking ID ni etiqueta; confirmar procedimiento de generación con Correo. Implementar asociación de pedido con shippingId y enlace privado de seguimiento. Definir reglas de embalaje medidas reales y confiables sin tocar productos; hasta entonces no cotizar automáticamente ni cobrar envío. Verificar importación idempotente, estados, pago, expedición. No activar producción ni enviar datos reales sin QA.

El panel de Envíos y retiros incluye consulta manual de tracking para administradores globales. No asocia eventos a pedidos ni modifica estados; no expone el servicio públicamente.
