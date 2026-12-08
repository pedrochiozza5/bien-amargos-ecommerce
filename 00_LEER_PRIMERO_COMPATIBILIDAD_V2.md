# Hotfix de compatibilidad V2 → V3

Este ZIP permite publicar el código V3 sobre una base V2.4.3 que todavía no recibió la migración V3.0.

## Qué queda operativo sin migrar la base

- catálogo, ficha, carrito y checkout;
- banners históricos activos;
- stock, reservas y WhatsApp;
- precios normales de la base V2.

El servidor detecta exclusivamente tablas o columnas V3 ausentes y usa la consulta V2 equivalente. No oculta errores de conexión, credenciales o permisos de MySQL.

## Qué queda pendiente hasta aplicar V3.0

- Marketing Studio: campañas, promociones y programación editorial;
- eventos de analítica comercial;
- snapshots de promociones y deduplicación SHA-256 de nuevas cargas multimedia.

## Publicación rápida en Hostinger

1. Subí este artefacto como el release de la aplicación y mantené las mismas variables `DB_*` que ya usa producción.
2. Ejecutá el flujo normal de Hostinger: `npm ci`, `npm run build` y reinicio de la app.
3. Comprobá `https://bienamargos.com.ar/api/products?brand=amargos&limit=1`, la home y una compra de prueba controlada.

No hace falta instalar ni iniciar MySQL en tu computadora para recuperar la tienda: el proceso en Hostinger se conecta a la base remota configurada allí. El mensaje `ECONNREFUSED 127.0.0.1:3306` solo indica que tu PC no tiene MySQL escuchando en el puerto local.

Cuando haya una ventana de mantenimiento y backup verificado, aplicá la migración desde el entorno que sí tiene acceso a la base de Hostinger, siguiendo [V3_0_MIGRATION.md](./V3_0_MIGRATION.md). Hasta entonces no ejecutes `db:migrate` en local para resolver este incidente.
