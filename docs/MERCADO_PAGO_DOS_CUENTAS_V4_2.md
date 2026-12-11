# Bien Amargos V4.2 — Mercado Pago con dos cuentas independientes

**Estado: diseño técnico + cimientos de código. NO implementado en el checkout, NO habilitado en producción.**

## Decisión de negocio

- `amargos` → Mercado Pago del titular de Bien Amargos.
- `enyerbados` → Mercado Pago del titular de Bien Yerbados.
- Cada comprador paga **directamente al titular de la marca**; CZTECNO no actúa como recaudador.
- Sin `marketplace_fee`, sin transferencias manuales, sin cuenta puente y sin dividir de forma ficticia un cobro.
- Cada marca deberá completar su situación fiscal y facturar sus propias operaciones. Uno de los titulares actualmente no está inscripto en ARCA; **no habilitar cobros reales para esa marca** hasta su regularización. Validar actividad y ARBA con contador.

## Enrutamiento seguro

El campo `products.brand_id` es la fuente de verdad. El cliente nunca puede elegir el titular que recibirá el dinero. El servidor obtiene la marca desde los productos efectivamente verificados durante la transacción de compra.

`getMercadoPagoMerchant(brand)` (server/lib/mercadoPagoAccounts.ts) exige:
- `MP_PAYMENTS_ENABLED=true` como interruptor general
- `MP_AMARGOS_ENABLED=true` o `MP_ENYERBADOS_ENABLED=true` como interruptor independiente (el no inscripto permanece apagado)
- credenciales completas exclusivas de esa marca
- `SELLER_USER_ID` distinto entre ambos comercios
- `ACCESS_TOKEN` distinto entre ambos comercios

Si la cuenta asignada a una marca está incompleta, **esa marca no ofrece Mercado Pago**; nunca se usa la cuenta de la otra como respaldo. Solo las disponibilidades booleanas pueden salir por una API pública; nunca Access Tokens ni secretos.

## Carrito combinado y experiencia de usuario

El checkout actual (src/pages/store/CheckoutPage.tsx) permite productos de ambas marcas en el mismo pedido y /api/orders genera un único total. Eso es incompatible con dos titulares independientes si se pretendiera realizar un solo cobro.

**Para V4.2 inicial:**
1. Al elegir `Pagar con Mercado Pago` con productos de ambas marcas, mostrar `Dos marcas, dos cobros separados` y sus subtotales.
2. Crear **dos pedidos**, uno por marca, con referencias independientes, usando ambos el mismo contacto y domicilio. Cada pedido inicia su propio checkout seguro.
3. No presentar éxito general hasta que los **dos pagos estén aprobados**; si solo uno se paga, explicar cuál está pendiente.
4. Alternativamente, el usuario puede seguir usando WhatsApp con el carrito mezclado, como hace actualmente. No romper esa ruta existente.
5. Nunca confirmar un pago basándose solo en el redirect del navegador.

Para reducir complejidad de la primera puesta en marcha, se puede ofrecer un aviso y pedir dos compras separadas en vez de automatizar el carrito mixto. En ese caso, **no se debe crear una orden online mixta**.

## Integración backend planeada

Stack existente: Fastify, TypeScript, MySQL y React/Vite.

- Checkout Pro **con Orders API**: `POST /v1/orders`, `type=online`, `processing_mode=manual`, `capture_mode=automatic_async` y `checkout_url` devuelto por Mercado Pago. Revisar la documentación vigente al implementar.
- `POST /api/payments/mercadopago/checkout`: calcular los montos **en el servidor** usando productos, variantes y promociones; validar `brand_id`; reservar stock; crear `payment_attempts`; solicitar la order remota con Access Token de la marca; persistir `provider_order_id`; devolver URL segura, referencia y estado. La operación remota no debe quedar dentro de una transacción MySQL prolongada. Diseñar idempotencia y recuperación si falla el paso remoto.
- `POST /api/payments/mercadopago/webhook/:brand`: validar `x-signature` con secreto de ESA marca; comprobar `user_id` / vendedor esperado; consultar la order por API usando el Access Token de ESA marca; verificar referencia externa, monto, moneda, entorno y pertenencia a la marca. Respuesta idempotente y registro de eventos.
- `GET /api/payments/mercadopago/status/:reference`: devolver solamente estado público limitado del intento, sin secretos ni datos de terceros. Requerir identificador aleatorio no adivinable (no solo `order_id` consecutivo).
- Ronda Admin: `Pagos` con filtro por marca, monto, estado, ID de transacción, motivo de rechazo, reintegros y conciliación. Permisos y auditoría separados.
- Pruebas: credenciales de TEST en staging, vendedores de prueba independientes, pagos aprobados/rechazados, webhooks repetidos/tardíos, navegación cancelada, faltantes de stock, retorno a web, y cobros de una marca jamás dirigidos a la cuenta de la otra.

## Stock y estados: atención especial

**Bloqueante antes de activar pagos:** hoy `/api/orders` reserva inmediatamente, con vencimiento de 30 minutos, y `/api/cron/release-stock` expira todos los `orders.status='pending'` vencidos. No usar ese flujo directamente con Mercado Pago sin cambiarlo:
- Estados de pago separados (`created`, `pending`, `approved`, `rejected`, `refunded`, `cancelled`) en `payment_attempts`.
- No liberar stock por mero timeout si una orden remota todavía puede confirmarse; primero consultar el estado real y, si hace falta, cancelar/expirar el intento de pago remoto.
- Una notificación tardía de pago aprobado obliga a reconciliar y resolver antes de descontar o entregar; jamás marcar pagado y reponer stock al mismo tiempo.
- Reconocer pagos solo tras consulta server-to-server con validación de monto, moneda, cuenta cobradora, marca, referencia y transacción.
- Dedupe en webhooks y en transiciones de pago; proteger contra doble acreditación y doble descuento.
- La reversión de stock se realiza una única vez con la transacción MySQL existente; las devoluciones deben contemplar entrega y stock por separado.

## Modelo MySQL propuesto

`scripts/migrations/2026-12-11-mercadopago-v42.sql` crea `payment_attempts` y `payment_webhook_events` sin modificar registros existentes. **No está aplicado**. Revisar junto al motor real y respaldar la BD antes de ejecutar manualmente. El esquema se ampliará si se implementa el pago mixto automatizado, reintentos y devoluciones parciales.

## Credenciales por marca (Hostinger, NO GitHub)

```dotenv
MP_PAYMENTS_ENABLED=false
MP_ENVIRONMENT=test
MP_AMARGOS_ENABLED=false
MP_AMARGOS_ACCESS_TOKEN=
MP_AMARGOS_WEBHOOK_SECRET=
MP_AMARGOS_SELLER_USER_ID=
MP_ENYERBADOS_ENABLED=false
MP_ENYERBADOS_ACCESS_TOKEN=
MP_ENYERBADOS_WEBHOOK_SECRET=
MP_ENYERBADOS_SELLER_USER_ID=
```

En Mercado Pago Developers, cada titular debe crear su **propia aplicación Checkout Pro**, obtener credenciales de prueba y configurar un Webhook para su marca. Cargar valores únicamente en Hostinger, nunca en commits, screenshots o chat. Las claves productivas se habilitan por marca solo cuando corresponda.

## Puesta en marcha

1. Mantener PR en borrador sin fusionar.
2. Completar y revisar código de checkout, webhook, stock y estados.
3. Crear BD de staging independiente, respaldar DB e imágenes; aplicar migración solo allí y verificar.
4. Configurar apps y credenciales de TEST en ambos titulares, testear hasta validar.
5. El titular sin inscripción ARCA regulariza su actividad; ambos confirman titularidad/facturación con contador.
6. Desplegar solo después de CI, backup verificable y aprobación comercial; mantener un interruptor de habilitación **por marca** además del global.
7. Para producción usar credenciales y URLs de producción con secretos independientes.

Fuentes:
- https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/create-order
- https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/notifications
- https://www.mercadopago.com.ar/developers/es/docs/split-payments/split-1-1/integration-configuration/integrate-marketplace
- https://www.arca.gob.ar/monotributo/ayuda/facturacion.asp
