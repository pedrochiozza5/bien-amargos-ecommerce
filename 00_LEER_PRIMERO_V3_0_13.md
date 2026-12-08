# BIEN AMARGOS + BIEN YERBADOS — V3.0.13
## RONDA ADMIN · CENTRO DE NOTIFICACIONES PRO + WEB PUSH

**Versión base:** V3.0.12.2 (corrección eliminación de banners). **Node.js:** 22+. **Base de datos:** MySQL.

### Qué quedó implementado
- Campanita profesional con cantidad de eventos sin leer, lista con estilos por gravedad y acceso al detalle.
- Página `/admin/notificaciones`: todos, sin leer, archivados, lectura individual y en bloque, archivo, paginación, filtros de marca, preferencias por administrador.
- Alertas de pedidos cuando se **registran en MySQL** y antes de abrir WhatsApp. NO equivalen a pago ni mensaje WhatsApp confirmado.
- Reseñas nuevas que quedan pendientes de moderación (Bien Amargos).
- Stock: aviso al cruzar el límite bajo y nuevamente al agotarse, tanto en reservas del checkout como ajustes de inventario.
- Eventos escritos **en la misma transacción** que el pedido o reseña, claves de deduplicación y cola de Web Push por dispositivo con reintentos.
- Push real basado en RFC8291 / VAPID con Node crypto (sin dependencia nueva ni proveedor pago). iPhone con PWA instalada en pantalla de inicio y permisos; navegadores compatibles en PC/Android.
- Roles y alcance: usuarios con marca restringida solo ven eventos de su marca; los operadores no ven reseñas ni alertas críticas del sistema; prueba de alerta visible solo para su dueño.
- Sin modificación del catálogo, banners, productos, pedidos anteriores, clientes, carrito ni fotos.

### IMPORTANTE: antes de tocar producción
1. Exportá un **backup de MySQL** con phpMyAdmin.
2. Guardá una copia de la carpeta persistente `uploads` y de las variables de entorno actuales.
3. Usá un ambiente de pruebas/staging si podés.
4. **Importá el nuevo archivo `database/migrations/V3_0_13_NOTIFICATION_CENTER.sql`** en la base correcta desde phpMyAdmin. Esta migración solo crea cinco tablas nuevas (aditiva, con `IF NOT EXISTS`). No contiene `DROP`, `DELETE`, `TRUNCATE`, `UPDATE` a tablas antiguas ni reinicializa la base.
5. Subí el **ZIP completo** del proyecto a Hostinger (o el parche por encima de V3.0.12.2); nunca borres `uploads` ni reemplacés tu `.env` real.
6. Con Node 22+, ejecutá `npm ci`, luego `npm run build` y reiniciá la app Node en Hostinger.
7. Recargá `/admin/notificaciones`; revisá que aparezca el centro de actividad y probá `Enviar notificación de prueba`.
8. Probá un pedido de prueba real, una reseña y una transición de stock bajo en staging. **Evitar ventas ficticias en producción**.

### Habilitar Push de verdad (requiere configuración adicional)
La campanita y el historial funcionan sin VAPID. Para que las alertas salgan al iPhone o PC con el navegador cerrado hay que configurar Web Push:

1. En tu PC con Node.js 22+ o terminal de Hostinger, ejecutá desde la raíz:
   `npm run generate:vapid`
2. Copiá **las tres variables** impresas a **Variables de entorno / .env de Hostinger**:
   - `VAPID_PUBLIC_KEY=...`
   - `VAPID_PRIVATE_KEY=...` (**secreta**, jamás publicarla, ni subirla a GitHub, ni compartirla por chat)
   - `VAPID_SUBJECT=mailto:correo-real-de-contacto@tu-dominio.com`
3. Usá el dominio público real con **HTTPS**. Conservá siempre el mismo par de claves. Cambiarlas obliga a registrar de nuevo los dispositivos.
4. Reiniciá Node para levantar el motor de entregas. El servidor comprobará automáticamente las variables: si no son válidas verás «Push pendiente de configurar».
5. Entrá como administrador en `/admin/notificaciones`; desde **el dispositivo al que quieras recibir avisos**, pulsá **Activar en este dispositivo**, autorizá el permiso de notificaciones y usá **Enviar notificación de prueba**.
6. En **iPhone**: abrí la web desde Safari, en Ronda Admin seleccioná **Compartir → Agregar a pantalla de inicio**, y abrí la aplicación instalada. El sistema permite pedir autorización push desde la PWA instalada (iOS 16.4+). Activá notificaciones en la app. Cada dispositivo se configura por separado.
7. Los avisos externos son notificaciones nativas, así que **iOS/Android eligen la tipografía y el aspecto del banner**. Se distinguen por emojis, título e ícono; dentro del panel hay tarjetas con colores y diseños específicos.

**Nota operativa:** el motor revisa la cola cada ~20 segundos mientras Node esté ejecutándose. El proveedor Apple/Google/Mozilla puede demorar o rechazar entregas y el dispositivo debe tener conectividad y permisos. No hay garantía absoluta de entrega instantánea.

### Colores de los eventos
- Pedidos registrados: verde, ícono de compra.
- Reseñas: dorado, estrella.
- Stock bajo: naranja.
- Agotados: rojo.
- Sistema: estilo de seguridad (solo superadmin en esta fase).

### Estado técnico verificado
- Las pruebas de reglas de marca, roles, endpoints push, firma VAPID ES256 y cifrado AES128GCM pasaron.
- Se validó sintaxis TS/TSX con transpiler de TypeScript.
- Vista previa visual **independiente** desktop/mobile sin desbordes, con datos ficticios; **NO** es screenshot del React compilado.
- **No se pudo compilar ni probar la integración completa** aquí: `npm ci --offline` no consigue la dependencia `zustand` del registro sin acceso a Internet. No contamos con MySQL real de Hostinger ni con un iPhone físico para validar recepción remota.
- Es obligatorio ejecutar `npm ci`, `npm run build` y pruebas manuales en staging para dar por aprobado el release.

### Tablas nuevas
`admin_notification_events`, `admin_notification_receipts`, `admin_notification_preferences`, `admin_push_subscriptions`, `admin_push_deliveries`.

### Alcance por fases
Esta versión cubre **pedidos, reseñas, stock y pruebas del sistema**. No genera todavía notificaciones automáticas de inicio de sesión sospechoso, marketing, mayoristas ni escalamiento por inactividad de pedidos. Esas automatizaciones requieren reglas posteriores y NO deben darse por implementadas.

### No hacer
- No ejecutar `db:init`, `db:seed` ni `setup:production` sobre la base con datos reales.
- No borrar `uploads` ni restaurar un esquema vacío.
- No publicar la clave VAPID privada ni la configuración de MySQL.
- No considerar cada apertura de WhatsApp como pago o venta confirmada.
