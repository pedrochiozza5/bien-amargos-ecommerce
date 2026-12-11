# V4.2 — Checkout: tres medios de pago
Cambios de interfaz en la rama feature/v4.2-mercadopago. WhatsApp sigue operativo; transferencia y Mercado Pago se muestran como próximos, sin cobrar.
El backend rechaza explícitamente métodos no habilitados antes de abrir una transacción o reservar stock. Los clientes antiguos siguen funcionando (default whatsapp).
El subtotal no incluye envío a coordinar. El módulo de pagos no se debe activar hasta resolver las cuentas, importes, reservas, conciliación y pruebas de integración.
Pruebas pendientes: npm ci, npm run typecheck:web, npm run build, npm test, pruebas de checkout móvil y escritorio en staging, solicitudes con paymentMethod no habilitado y verificación de stock sin cambios.
