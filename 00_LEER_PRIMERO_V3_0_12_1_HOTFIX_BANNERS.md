# Bien Amargos V3.0.12.1 — Hotfix «Banner inválido»

## Diagnóstico
En el administrador, seleccionar «Ambas marcas» producía `brandId: ""`. La API acepta `null` para banners compartidos. Esto hacía fallar la validación Zod antes de crear o editar el registro.

## Cambios
- `src/lib/bannerPayload.ts`: normaliza marca compartida, campaña opcional y fechas vacías.
- `src/pages/admin/AdminBanners.tsx`: aplica normalización al guardar y valida títulos de dos caracteres.
- `server/routes/admin.ts`: acepta por compatibilidad los formularios antiguos que manden `brandId: ""`; informa cuál campo es inválido en lugar del error genérico.
- `tests/bannerPayload.test.ts`: pruebas unitarias.

## Instalación en Hostinger
Aplicar parche sobre Bien Amargos V3.0.12, reemplazando los archivos con sus rutas originales. No ejecutar SQL, no tocar base MySQL ni `uploads`, ni restaurar `db:init`/`db:seed`. Conservar `.env`. Ejecutar el build de frontend y backend, reiniciar Node y recargar caché de página.

## Precaución
Respaldar el sitio antes de modificar archivos de producción. Este hotfix **no corrige tablas faltantes**: si aparece un nuevo error SQL, revisar el mensaje y migraciones con respaldo previo.

## Verificación
Crear un banner en «Ambas marcas», título de 2+ caracteres e imagen desktop. Editar el banner, duplicarlo y probar Bien Amargos y Bien Yerbados separadamente. Un error de validación debe indicar el campo concreto.
