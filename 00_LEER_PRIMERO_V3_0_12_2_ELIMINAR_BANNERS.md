# Bien Amargos V3.0.12.2 — Corrección de DELETE sin body

## Problema
Al eliminar un banner desde Admin → Carrusel, aparecía:

> Body cannot be empty when content-type is set to 'application/json'

La función compartida `src/lib/api.ts` enviaba `Content-Type: application/json` incluso cuando la petición `DELETE` no tenía cuerpo. Fastify rechaza la solicitud antes de llegar al endpoint que elimina el registro.

## Cambio aplicado
- `src/lib/api.ts`: solo añade el encabezado JSON si realmente se proporciona un body; mantiene FormData sin encabezado explícito para que el navegador calcule el boundary.
- No cambia las rutas del backend ni las consultas SQL.
- Corrige el envío de solicitudes DELETE sin cuerpo en otros módulos que usen `apiSend` (FAQ, reseñas, marketing, multimedia, etc.).
- `tests/apiSend.test.ts`: siete pruebas aisladas del transporte HTTP.
- Se conservan las mejoras de banners de la V3.0.12.1.

## Instalación recomendada — parche sobre V3.0.12.1
1. Hacer un respaldo del código y, por precaución, de MySQL y uploads.
2. Subir con FileZilla solo `src/lib/api.ts`, respetando la ruta del proyecto. Las pruebas y este documento son opcionales para producción.
3. En el proyecto de Hostinger, reconstruir el frontend con `npm run build` (necesita dependencias instaladas).
4. Reiniciar el servicio Node.js de la aplicación y recargar el panel con Ctrl+F5.
5. Probar eliminar un banner de prueba, luego comprobar que el resto del catálogo sigue intacto.

**IMPORTANTE:** reemplazar solo el `.ts` sin reconstruir el frontend no modifica el JavaScript que ve el navegador. Este es un cambio de código fuente, no un paquete `dist` compilado.

## Seguridad de los datos
- NO hay migraciones SQL.
- NO ejecutar `npm run db:init`, `npm run db:seed` ni `setup:production`.
- NO borrar ni sobrescribir la carpeta `uploads` o el archivo `.env`.
- El archivo multimedia del banner no se borra: el endpoint elimina solo su registro `home_banners`.

## Pruebas realizadas
En Node.js 22, usando `node --experimental-strip-types --test`:
- `tests/apiSend.test.ts`: 7/7 aprobadas.
- `tests/bannerPayload.test.ts`: 6/6 aprobadas.
- ZIP íntegro: verificado.

No se ejecutó el build integral React+Fastify ni integración contra un servidor MySQL/Hostinger real, por falta de las dependencias instaladas en este entorno. Recomendada prueba en staging.
