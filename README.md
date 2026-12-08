# Bien Amargos / Bien Yerbados — Ecommerce

Repositorio privado para el código de la tienda. **Todavía no está conectado a Hostinger.**

## Desde iPhone: importar V4.1 con un único ZIP

1. Descargá el archivo **BIEN_AMARGOS_V4_1_GITHUB_PREPARADO.zip** que te pasé en ChatGPT. Guardalo en **Archivos** y **no lo descomprimas**.
2. En Safari, entrá a este repositorio, elegí **Add file → Upload files**. Si no aparece, usá **Solicitar sitio de escritorio**.
3. Elegí el archivo ZIP original y dejá seleccionada la rama **main**. Tocá **Commit changes**.
4. Abrí la pestaña **Actions**, buscá **Importar código desde ZIP** y comprobá que finalice correctamente.
5. Al terminar aparecerán `package.json`, `src/`, `server/`, `public/`, etc. Se borrará el ZIP del repositorio y se creará la rama `develop`.

El workflow revisa la integridad SHA-256 del paquete antes de importarlo. No acepta un ZIP diferente.

## Protección de producción

- **No conectar todavía Hostinger a main:** V4.1 debe compilarse y probarse primero en staging.
- Nunca subir archivos `.env`, claves VAPID, bases MySQL ni fotografías persistentes de `uploads`.
- Usar base y fotografías **independientes** en staging.
- No ejecutar `db:init` ni `db:seed` en producción.
- Las claves `VAPID_*` y `DB_*` permanecen en las variables privadas de Hostinger.

Más información, tras importar: `docs/DEPLOY_HOSTINGER_GITHUB.md`.
