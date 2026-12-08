# QA V4.1 — verificación local (2026-12-08)

## Aprobado

- 5/5 pruebas SEO V2.4 anteriores.
- 9/9 pruebas nuevas V4.1: promoción, variantes, stock, precios inválidos, marcas, categorías, rutas, HTML escapado y ausencia de vendedores/reseñas inventados.
- 5/5 pruebas de papelera heredadas.
- Total: **19/19** pruebas aisladas aprobadas en Node 22 con `--experimental-strip-types`.
- TypeScript estricto sobre `seoPresentation.ts` y `seoFallback.ts` sin dependencias externas: **PASS**.
- Análisis sintáctico (TypeScript transpileModule): 12 archivos modificados/relevantes, **0 errores sintácticos**.

## No ejecutado; no marcar como PASS

- npm ci offline falla ENOTCACHED con `zustand-5.0.15.tgz`; intento online falló EAI_AGAIN / npm exit handler.
- Build Vite, comprobación completa de tipos, npm test general, Playwright, MySQL y Hostinger: NO VERIFICADOS.
- No se dispone de Search Console/GA4/CrUX/PSI con métricas reales ni verificación de render JavaScript de staging.
- No hubo despliegue a producción ni modificación de base de datos.

## Riesgo residual

Se debe validar en staging con campañas reales y bases de datos clonadas la paridad de precios, estado 404, el render inicial, el comportamiento de cache HTTP y tiempo de respuesta. La batería aislada prueba las funciones, **no** el sistema web completo.
