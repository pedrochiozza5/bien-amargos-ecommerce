# V4.2 — Mercado Pago multivendedor | Fase 1
Estado: base técnica en rama aislada. No habilita cobros, no modifica rutas ni interfaz, no se ejecuta automáticamente.

## Decisión pendiente de los titulares
Identificar al vendedor real por producto (no asumir que cada marca pertenece a una persona). Cada vendedor habilitado debe tener cuenta comercial propia y situación fiscal adecuada; consultar contador. No rotar cuentas para evitar obligaciones. No almacenar tokens en MySQL ni en frontend. Usar aplicaciones de cada titular con autorización explícita o modelo OAuth si corresponde a marketplace.

## Modelo propuesto
- Dos identificadores internos seller_a y seller_b; ninguno habilitado por defecto, sin asignación automática de catálogo.
- Una preferencia Checkout Pro por vendedor y pedido; carrito de vendedores distintos mantiene WhatsApp o deberá dividirse en pedidos y pagos explícitos. No prometer split en un único pago con esta API.
- Mantener WhatsApp y checkout actual. Cobro online inicial solo para retiro o envío con importe previamente confirmado; hoy shipping_cost es 0 porque se coordina por WhatsApp.
- Entorno de pruebas aislado con cuentas de prueba. Ningún cobro real hasta autorización comercial y QA.

## Archivos y migración
V4_2_PAYMENT_FOUNDATION.sql crea tablas nuevas únicamente. Ejecutar manualmente en copia de staging, con backup. El script migrate.ts vigente solo gestiona V3; no ejecuta esta migración. No se ha probado aún contra MySQL. No aplicar en producción.
paymentRouting.ts valida vendedor único y confronta importe, moneda, referencia, cuenta, estado y ambiente de una respuesta consultada directamente al proveedor.
Pruebas: npx tsx --test tests/paymentRouting.test.ts ; npm run build ; npm run typecheck:web.

## Fase 2 — antes de exponer un endpoint
1. Configurar credenciales privadas por vendedor y entorno en Hostinger, sin compartir por chat. Crear aplicaciones Checkout Pro con los titulares; secretos de webhook separados. Feature flag desactivada por defecto. No usar credenciales reales en staging.
2. Reutilizar transacción actual de orders.ts para precio, promociones y reserva. Obtener vendedor desde BD, no del navegador. Crear intento persistente e identificador idempotente antes de contactar al proveedor; no permitir intentos simultáneos ni duplicar pedidos al reintentar.
3. Crear preferencia server-side con referencia opaca del intento, monto del pedido, expiración y URL HTTPS. No mantener transacción MySQL abierta durante llamadas externas. Ante timeout incierto no reintentar a ciegas: reconciliar antes de generar otra preferencia.
4. Webhook: verificar firma HMAC por aplicación según documentación; consultar API de pagos usando credenciales del vendedor esperado. Verificar referencia, cuenta, ARS, importe, ambiente y estado. Persistir registros e impedir procesamiento duplicado y regresión de estado. Nunca aprobar por back_urls.
5. Coordinar cron.ts, restoreStockForOrder y cambios administrativos con el estado de pago mediante bloqueo de pedido. No liberar stock con pago aprobado o incierto. No confirmar automáticamente pagos tardíos sobre pedidos expirados/cancelados: revisión humana, reposición validada o devolución. No repetir descuento de stock al aprobar. Tratar reintegros, pagos duplicados y contracargos explícitamente.
6. Añadir estado de pago separado del estado logístico, retorno del checkout con consulta segura, panel administrativo y notificaciones. Evitar PII y tokens en logs. No almacenar tarjetas.
7. Probar rechazo, pendiente, aprobado, webhook duplicado/desordenado, carrera cron/webhook, pago tardío, monto/cuenta incorrectos, credenciales faltantes, pedidos mixtos y regresión WhatsApp.

## Referencias
- https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-preferences/overview
- https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-preferences/create-payment-preference
- https://www.mercadopago.com.ar/developers/es/docs/split-payments/split-1-1/prerequisites

## Activación
Pendiente de decidir asignación de vendedores, fiscalidad, credenciales de prueba, staging y completar fase 2. No fusionar ni desplegar como integración terminada.
