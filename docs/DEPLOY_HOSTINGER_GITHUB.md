# Bien Amargos — GitHub + Hostinger (sin perder datos)

## Estado del proyecto
- Código base: V4.1.0 (aún requiere validar build e integración en staging).
- Runtime: Node.js 22, Fastify + Vite, base MySQL externa/persistente.
- Build: `npm ci` + `npm run build`; comando de arranque: `npm start`.
- No activar `npm run db:init`, `db:seed`, `setup` ni `setup:production` en deployment automático.
- No usar GitHub Actions para ejecutar migraciones ni ingresar contraseñas de producción.

## 1. Crear repositorio privado (sin deploy)
1. Abrí https://github.com/new.
2. Nombre sugerido: `bien-amargos-ecommerce`, visibilidad **Private**.
3. Elegí **sin** README, sin .gitignore y sin licencia: este paquete ya contiene los archivos.
4. En Windows/Arch descomprimí el paquete y ejecutá el script `PUBLICAR_EN_GITHUB.ps1` / `.sh` usando la URL HTTPS del repositorio, o ejecutá los comandos manuales del script.
5. Verificá en GitHub que existan las ramas **main** y **develop**.
6. Importante: **el main inicial contiene V4.1, no necesariamente la versión instalada en producción**. NO vincular directamente producción todavía.

## 2. Respaldo real previo a vincular producción
1. Exportá MySQL desde phpMyAdmin (SQL completo, estructura y datos); guardá el archivo **fuera** de GitHub.
2. Respaldá las imágenes realmente usadas: en producción, `UPLOAD_DIR` si está configurado, o `~/.bienamargos/uploads` si el runtime utiliza el valor predeterminado. Confirmá dónde están con SSH/administrador de archivos y que el backup contiene las fotos que se abren en la tienda.
3. Conservá variables de entorno de Hostinger: `DB_*`, `JWT_SECRET`, `CRON_SECRET`, `VAPID_*`, `PUBLIC_URL`, `ORDER_WHATSAPP`, etc. NO exportarlas al repo.
4. Conservá ZIP y configuración del último despliegue correcto. Documentá las rutas actuales de app y uploads.
5. Verificá que `AUTO_MIGRATE_SCHEMA=false` y que el arranque no ejecute `db:init` ni `db:seed`.

## 3. Ensayar en staging aislado
1. Creá un **sitio Node.js de pruebas** en Hostinger, con subdominio propio.
2. Vinculá el repositorio privado y seleccioná la rama `develop`.
3. Usá una **copia independiente** de la base MySQL y un directorio de uploads independiente. Nunca probar escritura o migraciones sobre producción.
4. Configurá variables de staging del lado de Hostinger y Node 22.
5. Verificá `npm ci`, `npm run build`, `npm start`, y `/api/health`.
6. Probá catálogo, fotos reales, compra WhatsApp, variantes, reseñas, administración, notificaciones y SEO. Push en staging debe usar su propia configuración o estar desactivado para evitar avisos de prueba a los clientes.
7. La integración a GitHub dispara deploys al recibir pushes a la rama conectada.

## 4. Vincular producción solo luego de validar
1. Repetí backup de MySQL y fotos; verificá restaurabilidad.
2. Si V4.1 fue validada en staging, aprobá integrar `develop` a `main`.
3. En el dashboard **actual** de Node.js en Hostinger, junto a `Redeploy`, abrí el menú `⋮` y elegí `Deploy from Git`.
4. Autorizá GitHub, seleccioná `bien-amargos-ecommerce` y rama `main`. **Advertencia**: Hostinger puede sobrescribir archivos del despliegue previo al conectar Git; por eso el respaldo es obligatorio.
5. Verificá todas las variables de entorno; NO cambies contraseñas/VAPID si funcionan.
6. Activá Auto-deployment solamente después de validar el primer despliegue y los datos persistentes.
7. Seguí las pruebas de humo: `/api/health`, URLs `/uploads/`, inicio de sesión admin, pedidos, reseñas, SEO, imágenes y Web Push.

## 5. Operación diaria y rollback
- Cambios: rama `develop` → Pull Request hacia `main` → verificar CI → aprobar y fusionar. Hostinger despliega `main` automáticamente si Auto-deployment está encendido.
- Para pausar despliegues: Hostinger Dashboard → `Auto-deployment` → `Turn off auto-deployment`.
- Para regresar al código anterior: Hostinger Dashboard → `Deployments` → `Roll back` (si hay versiones disponibles); un rollback de código **no revierte MySQL ni archivos subidos**.
- Para despliegues de cambios de base: migraciones separadas, no destructivas, con backup y plan de rollback.

## Referencias oficiales
- https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/
- https://www.hostinger.com/support/how-to-redeploy-a-node-js-application/
