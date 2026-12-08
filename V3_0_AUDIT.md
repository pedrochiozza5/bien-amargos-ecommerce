# Bien Amargos V3.0 — auditoría técnica verificable

## Alcance de esta auditoría

Se auditó la copia fuente entregada como `BIEN_AMARGOS_V2_4_3_IMPORTADOR_KML_COMPLETO.zip`. No se recibió una base de producción, `.env`, uploads persistentes, credenciales de Hostinger ni acceso al dominio. Por eso este informe distingue evidencia local de validaciones que deben hacerse antes de publicar.

### Evidencia local de partida

| Verificación | Resultado |
| --- | --- |
| Instalación y dependencias | `npm ci` completó y `npm audit --omit=dev` finalizó con 0 vulnerabilidades. Se actualizó `@fastify/static` a una versión compatible con Fastify 5 que corrige los avisos de traversal/bypass detectados en la línea anterior. |
| Compilación | `npm run typecheck:web` y `npm run build` finalizaron correctamente sobre el release final. |
| Pruebas unitarias | `npm test` finalizó con 46 pruebas aprobadas, incluidas reglas de promoción, horarios comerciales y la garantía de que una promoción nunca incrementa un precio. |
| Pruebas E2E | `npm run test:e2e` finalizó con 20/20 escenarios Chromium aprobados contra API simulada, sin tocar datos comerciales. |
| Fuente de datos | No hay `uploads/`, `.env`, `node_modules`, `dist` ni datos productivos incluidos en el ZIP. |
| KML | El importador está cubierto por pruebas; el KML enlazado a My Maps depende de que Google permita exportarlo. |

Las cifras de rendimiento incluidas en [V3_0_PERFORMANCE.md](./V3_0_PERFORMANCE.md) son tamaños generados por el build local; no son una afirmación de Core Web Vitals en producción.

## Arquitectura comprobada

```text
React 19 + TypeScript + Vite
        │
        ├── Storefront: home, catálogo, producto, carrito, checkout WhatsApp
        ├── Ronda Admin: catálogo, pedidos, stock, multimedia, contenido, mapa
        └── React Query / Zustand / rutas diferidas
                 │ HTTP con cookie administrativa
Fastify + Node.js 22
        ├── catálogo, pedidos, administración, uploads, KML, cron, SEO
        ├── JWT HTTP-only, RBAC y alcance por marca
        ├── SEO renderizado en servidor / sitemap / redirecciones históricas
        └── uploads persistentes fuera del release
                 │
MySQL / MariaDB
        ├── marcas, productos, variantes, imágenes y multimedia
        ├── pedidos, reservas de stock, movimientos y auditoría
        ├── banners, FAQ, Materos por el Mundo
        └── V3: campañas, promociones y eventos comerciales (aditivos)
```

## Dependencias funcionales críticas

| Flujo | Dependencias que no deben romperse |
| --- | --- |
| Catálogo y ficha | `products`, `product_variants`, galerías, categorías, API pública, URLs `/producto/:slug`. |
| Carrito y checkout | Zustand cliente solo para intención; Fastify recalcula stock/precio, crea reserva y construye el enlace WhatsApp. |
| Stock | Transacciones de pedido, `stock_movements`, expiración/cancelación y cron autenticado. |
| Administración | Cookie JWT, permisos por rol, `brand_scope`, `audit_logs` y APIs `/api/admin/*`. |
| Multimedia | `media_assets`, referencias de producto/variante/categoría/banner/mapa y `UPLOAD_DIR` persistente. |
| SEO | Render HTML en servidor, sitemap, robots, canonical, datos estructurados y redirecciones `.php` existentes. |
| Materos por el Mundo | `materos_locations`, importación KML/My Maps aditiva e idempotente. |

## Hallazgos iniciales y respuesta V3

1. **Deriva de identificadores de versión.** El ZIP se llama V2.4.3, `package.json` indicaba V2.4.0 y documentos previos usan V9–V11. V3 debe identificarse mediante la migración `V3_0_COMMERCE_EXPERIENCE`, su checksum y el artefacto de entrega, no por esos textos históricos.
2. **Marketing Studio incompleto.** La base tenía banners simples, pero no entidades de campaña, programación, reglas de promoción ni eventos de embudo. V3 agrega tablas aditivas de campañas, promociones, elegibilidad y eventos; conserva `home_banners`.
3. **Promociones no confiables si se calculan en el navegador.** El precio confirmado debe decidirse dentro de la transacción del pedido. V3 reserva snapshots de promoción y precio base en `order_items`; el navegador solo muestra información.
4. **Migraciones dispersas.** El esquema histórico mezcla snapshot y `ALTER`. V3 aporta una migración explícita, bloque de exclusión mutua, ledger `schema_migrations`, `--dry-run` y `--verify`.
5. **Medios.** El proyecto ya protege referencias antes de borrar. V3 agrega `media_assets.sha256` para una deduplicación segura de nuevas cargas; los archivos y filas existentes no se recortan ni se modifican.
6. **Operación.** El ZIP no puede demostrar backup, Hostinger, envío de WhatsApp, permisos reales o CWV. El procedimiento reproducible está en [V3_0_MIGRATION.md](./V3_0_MIGRATION.md) y las validaciones obligatorias en [V3_0_QA.md](./V3_0_QA.md).

## Principios de migración V3

- Solo `CREATE`, `ADD COLUMN` e índices nuevos; no hay `DROP`, `TRUNCATE`, seed ni reescritura de productos, pedidos, clientes, stock, fotos o puntos.
- La migración es reejecutable. Si una ejecución se interrumpe después de DDL implícito, se vuelve a ejecutar; el ledger se registra solo tras completar y verificar la estructura.
- Las campañas almacenan `DATETIME` como hora civil de `America/Argentina/Buenos_Aires`. El backend debe evaluar activación y expiración usando esa misma convención, sin depender de una sesión de administrador abierta.
- Las reglas de promoción se validan en la API y vuelven a evaluarse al reservar un pedido. Nunca se acepta un importe enviado por el navegador.
- Los eventos comerciales no incluyen nombre, teléfono, email, dirección, IP ni identificador personal del visitante.

## Límites de la evidencia

No puede certificarse desde esta copia:

- que una migración corra sobre la versión real de MySQL/MariaDB de Hostinger;
- que la carpeta de uploads de producción sea persistente y recuperable;
- que el cron de Hostinger llegue a la URL protegida;
- que el mapa de Google permita exportar el KML enlazado;
- LCP, INP o CLS reales en dispositivos/redes de clientes;
- compatibilidad con datos históricos no presentes en el ZIP.

Esos puntos no bloquean la preparación del release, pero sí bloquean una declaración honesta de publicación definitiva hasta completar el checklist de QA.
