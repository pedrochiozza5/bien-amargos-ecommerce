# BIEN AMARGOS / BIEN YERBADOS V3.0.14 — PUSH & PWA ADMIN

**Versión base: V3.0.13**, con VAPID funcionando en Hostinger. Node.js 22+, React/Vite, Fastify, MySQL. Esta versión se concentra en estabilidad y administración de dispositivos, sin rediseñar la tienda ni alterar el checkout.

## Novedades implementadas

- **Mis dispositivos:** listado por administrador, identificación del dispositivo actual, nombres editables (iPhone/PC), pausa, categorías independientes (pedidos, reseñas, stock, sistema), revocación por dispositivo y pruebas individuales.
- **Horarios silenciosos por dispositivo:** definidos en hora local IANA (ej. Buenos Aires), con cruce de medianoche. Los avisos ordinarios quedan diferidos hasta el fin del horario; los críticos y las pruebas pasan siempre. Un dispositivo pausado no recibe ningún aviso, ni críticos.
- **Sin ráfagas de avisos antiguos al reactivar:** cambiar preferencias reinicia el punto de suscripción a efectos de la distribución de eventos y cancela entregas pendientes. El historial de eventos del panel permanece intacto.
- **Estado informativo de entrega:** registrado, aceptado por el proveedor, pendiente, reintentando, último envío incompleto. *Aceptado por el proveedor no significa leído en el celular.*
- **Prueba individual:** el aviso de prueba se envía solo al dispositivo elegido, sin duplicarse en los otros equipos del administrador; disponible para usuarios con `dashboard.view`.
- **Mayor aislamiento en navegadores compartidos:** cuando un dispositivo cambia de cuenta admin, se limpian sus entregas anteriores.
- **PWA:** accesos directos a Notificaciones y Pedidos en el manifiesto, acciones de abrir aviso cuando el navegador lo permite y renovación automática de suscripción si el navegador dispara el evento correspondiente y mantiene una sesión válida. Sin cachear APIs ni credenciales.
- **Identidad por categoría:** las tarjetas internas conservan diseños separados; Push externo utiliza emojis y textos de acción de pedidos, reseñas, stock y pruebas. iOS/Android controlan el aspecto final del sistema operativo.

## Instalación en Hostinger (IMPORTANTE)

1. **Respaldá MySQL, carpeta `uploads`, `.env` y configuración de Hostinger**. Si es posible probá primero en staging.
2. Importá `database/migrations/V3_0_14_PUSH_DEVICES.sql` por phpMyAdmin en la misma base donde ya corre V3.0.13. Solo crea una tabla: `admin_push_device_settings`. Es reejecutable (CREATE TABLE IF NOT EXISTS). No tiene `DROP`, `DELETE` ni `UPDATE` a datos de negocio.
3. Subí el ZIP completo o el parche de archivos encima de V3.0.13, conservando las carpetas persistentes y todas las variables del entorno.
4. Ejecutá `npm ci`, luego `npm run build`, y reiniciá Node.js (no ejecutes `db:init`, `db:seed` ni `setup:production`). Refrescá `/admin/notificaciones` con Ctrl+F5 o desde la app instalada.
5. **No regeneres las claves VAPID:** ya te están funcionando. Conservá `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` y `VAPID_SUBJECT` exactamente como están.
6. En `/admin/notificaciones` buscá **Mis dispositivos**. Comprobá que aparezcan los dispositivos ya dados de alta. Renombrá, pausá, configurá categorías y horarios, y usá **Probar este equipo**.
7. Probá una notificación ordinaria durante horario silencioso y otra crítica fuera de producción en staging. Confirmá también que la campanita y el historial sigan funcionando.

### Si hay algún problema

- `Table ... admin_push_device_settings doesn't exist`: falta importar la migración V3.0.14.
- Si la lista aparece vacía, confirmá que estás ingresando con **el mismo usuario administrador** con el que activaste Push en V3.0.13.
- Si un dispositivo se desconecta, abrí el administrador desde ese equipo y usá **Activar en este dispositivo**. Si rotaste VAPID, las suscripciones viejas necesitan registrarse otra vez.
- Si un dispositivo acepta la prueba pero no la muestra, verificá el permiso de notificaciones del sistema operativo, modos No molestar y la app PWA instalada.
- El horario silencioso se aplica a **notificaciones externas**. Las novedades continúan apareciendo en el historial del administrador.

## Seguridad y datos

La migración V3.0.14 **solo crea una tabla nueva**. No edita productos, pedidos, precios, fotos, reseñas, banners ni sus eventos existentes. Los endpoints comprueban la propiedad del dispositivo por `admin_id`; no devuelven endpoints ni claves privadas al cliente. La cola sigue respetando las marcas autorizadas y preferencias globales.

Los avisos críticos están exentos de silencio horario, pero **no** de una pausa explícita o de las restricciones por permisos y categoría. Las notificaciones Web Push dependen de los proveedores y conectividad: no se garantiza un tiempo exacto ni apertura/lectura del aviso externo.

## Estado de QA

- Pruebas aisladas Node: permisos de marca y roles, seguridad de endpoints, firma y cifrado VAPID, validación de horarios, horario cruzando medianoche, categorías por dispositivo y acceso de prueba individual.
- Comprobación de sintaxis/transpilación de los TS/TSX modificados y `node --check` del Service Worker.
- No se probaron MySQL real, Fastify instalado, compilación integral con dependencias npm, ni la entrega a un iPhone físico de Hostinger en este entorno. Validalos en staging antes de producción.

**Próxima fase propuesta:** V3.0.15 — Automatizaciones operativas: pedidos pendientes, escalamiento, reglas y digest diario (requiere definir tiempos y políticas).
