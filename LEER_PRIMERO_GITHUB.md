# Bien Amargos — Código V4.1 preparado para GitHub

Este paquete es código para versionar, **NO un deploy listo para producción**. No está publicado ni conectado a Hostinger.

**IMPORTANTE**: el repositorio `main` inicial va a contener el código V4.1 que aún tiene pendiente build completo e integración real en Hostinger. No lo conectes directamente con la tienda actual. Primero staging.

**Primer paso en GitHub:** crear repositorio privado vacío llamado `bien-amargos-ecommerce` (sin inicializar README, .gitignore ni licencia).

**Después desde tu PC:** descomprimir, abrir PowerShell en la carpeta y ejecutar:

`./PUBLICAR_EN_GITHUB.ps1 -RepoUrl 'https://github.com/TU-USUARIO/bien-amargos-ecommerce.git'`

Si GitHub solicita autenticación, completarla mediante Git Credential Manager o `gh auth login`. Nunca pegues contraseñas ni tokens en el chat.

**Siguiente paso**: leer `docs/DEPLOY_HOSTINGER_GITHUB.md` y preparar staging aislado + backups de MySQL y uploads ANTES de pulsar `Deploy from Git` en producción.

No ejecutar `npm run db:init`, `npm run db:seed` o `npm run setup:production` en producción.
