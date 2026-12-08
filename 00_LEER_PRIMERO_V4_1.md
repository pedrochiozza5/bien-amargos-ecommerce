# Bien Amargos / Bien Yerbados — V4.1 SEO ENGINE

Fuente: V3.0.14.1 + auditoría V4.0. Esta actualización se entrega en código, **no desplegada**.

## Qué cambia

- SEO unificado de Fastify y React en rutas públicas.
- Precios y stock reales de la API en HTML inicial y JSON-LD (incluyendo promociones).
- Metadatos por categorías y marcas coherentes con navegación SPA.
- HTML semántico con breadcrumbs, canonicals, 404/noindex y rutas históricas conservadas.
- Se elimina la atribución de vendedor legal no confirmada en el JSON-LD.
- Documentación de auditoría, pruebas, rollback y pasos posteriores de AEO/GEO.

## Instalación (solo después de probar staging)

1. Respaldar base de datos, archivos `uploads`, `.env` y release actual.
2. Usar ZIP completo o parche SOLO si la base es la V3.0.14.1 exactamente.
3. En Hostinger: Node.js 22, `npm ci`, `npm run typecheck:web`, `npm run build`, reiniciar Node.
4. Comprobar URLs de producto/categoría con y sin JavaScript; validar rich results en Google.
5. Ver `docs/V4_1_IMPLEMENTATION.md`, `docs/V4_1_QA.md`, `docs/V4_1_ROLLBACK.md`.

**SQL:** ninguno. No ejecutar ningún script `db:init` o `db:seed`.
**VAPID:** mantener claves existentes. **Uploads:** conservar carpeta persistente.
**PENDIENTE:** build completo, E2E, métricas y confirmación de datos en staging real.
