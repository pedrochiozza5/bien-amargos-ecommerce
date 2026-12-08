# Hostinger — despliegue reproducible de V3.0

## Artefacto esperado

El ZIP de fuente debe contener directamente `package.json`, `package-lock.json`, `src/`, `server/`, `scripts/`, `database/`, `public/` y la documentación. No debe contener `node_modules`, `.env`, secretos, dumps, uploads de usuarios ni `dist` desactualizado.

En el panel de Hostinger configurá:

- Node.js **22.x**;
- directorio de aplicación: raíz del artefacto;
- build: `npm run build`;
- entrypoint: `server.js`;
- variables de entorno definidas en el panel, nunca empaquetadas.

## Variables necesarias

| Variable | Uso |
| --- | --- |
| `NODE_ENV=production` | Cookies seguras y validaciones de producción. |
| `AUTO_MIGRATE_SCHEMA=false` | Obliga a aplicar V3 con `npm run db:migrate`, no durante el arranque web. |
| `PORT` | Puerto asignado por Hostinger. |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | MySQL/MariaDB. |
| `JWT_SECRET` | Secreto aleatorio de al menos 32 caracteres. |
| `ORDER_WHATSAPP` | Destino de pedidos si no se configura en la base. |
| `UPLOAD_DIR` | Ruta persistente fuera del release; verificar lectura/escritura. |
| `PUBLIC_URL` | `https://bienamargos.com.ar` en producción. |
| `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION` | Opcionales. |
| `CRON_SECRET` | Autentica trabajos internos; enviarlo como `x-cron-secret` o `Authorization: Bearer`, nunca en una query pública. |

## Procedimiento

> Si el objetivo inmediato es recuperar una tienda que todavía tiene la base V2, podés publicar este release y reiniciarlo antes de la migración: el storefront entra en modo de compatibilidad y funciona sin promociones V3. No ejecutes `db:migrate` desde una PC que no tenga acceso a MySQL de Hostinger. Los pasos 1–7 siguientes son el procedimiento para habilitar posteriormente Marketing Studio y datos V3.

1. Hacé el backup de MySQL y uploads descrito en [V3_0_MIGRATION.md](./V3_0_MIGRATION.md).
2. Subí el artefacto a staging. Instalá dependencias:

   ```bash
   npm ci
   ```

3. Verificá configuración y DB en modo solo lectura:

   ```bash
   npx --no-install tsx scripts/preflight.ts --db
   ```

4. Compilá y probá el mismo árbol:

   ```bash
   npm run build
   npm test
   ```

5. Inspeccioná la migración sin escritura y luego aplicala:

   ```bash
   npx --no-install tsx scripts/migrate.ts --dry-run
   npx --no-install tsx scripts/migrate.ts
   npx --no-install tsx scripts/migrate.ts --verify
   ```

6. Reiniciá la aplicación desde Hostinger. Confirmá `/api/health`, home de ambas marcas, una imagen histórica, carrito, pedido staging y cron autenticado.
7. Completá [V3_0_QA.md](./V3_0_QA.md). Solo después repetí el mismo procedimiento en producción con un backup recién generado.

## Operación posterior

- Configurá el scheduler de Hostinger para liberar reservas y sincronizar ciclo comercial con autenticación por header. Verificá en logs que no se imprima el secreto.
- Confirmá que el scheduler usa zona de Argentina o que el backend compara horarios comerciales explícitamente en `America/Argentina/Buenos_Aires`.
- Conservá el artefacto anterior y el registro del deploy (fecha/hora, checksum de migración, commit/release, resultado de smoke test).
- Si falla un cambio de código, seguí rollback no destructivo de [V3_0_MIGRATION.md](./V3_0_MIGRATION.md); no elimines tablas o columnas V3 durante una reversión ordinaria.
