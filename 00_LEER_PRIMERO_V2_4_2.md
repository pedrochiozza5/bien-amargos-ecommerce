# BIEN AMARGOS V2.4.2 — PROYECTO COMPLETO (SEO + FAVICON)

**Incluye el proyecto de V2.4 con la corrección de favicon para Google, Safari y otros navegadores.**

## Cambios respecto a V2.4
- `index.html`: enlaces `rel=icon` a `/favicon.ico`, `/brand/favicon-96.png`, `/brand/favicon-192.png` y apple-touch-icon.
- `public/favicon.ico` y `public/brand/favicon-96.png` agregados.
- `public/brand/favicon-192.png` y `public/brand/apple-touch-icon.png` actualizados.
- Se mantiene la V2.4 con SEO, sitemap y la tienda previa; sin cambios en MySQL, productos ni pedidos.

## Instalación recomendada en Hostinger Node.js
1. **Respaldo:** exportá MySQL y hacé copia de la carpeta persistente de imágenes (por ejemplo `$HOME/.bienamargos/uploads`, o el valor real de `UPLOAD_DIR`).
2. **No borres ni reemplaces** la carpeta donde se guardan las fotos subidas desde el admin. **No ejecutes `npm run db:init`, `setup:production` ni `setup:demo`** para una simple actualización del código.
3. Subí este ZIP como versión completa del proyecto en la sección Node.js de Hostinger; asegurate de conservar la configuración de variables de entorno existente.
4. Usá Node.js **22**; ejecutá `npm ci` (si Hostinger no lo hace) y **`npm run build`**. El build de Vite copia automáticamente los iconos de `public/` hacia `dist/client/`, que es la carpeta que sirve Fastify.
5. Iniciá/reiniciá el servicio con el comando habitual (`npm start`, ejecuta `server.js`) y comprobá la portada, catálogo, imágenes y panel admin antes de considerar finalizado el despliegue.
6. Comprobá estas rutas: `https://bienamargos.com.ar/favicon.ico` y `https://bienamargos.com.ar/brand/favicon-96.png`. Deben devolver el icono, **no una página 404 de la tienda**.
7. Cuando el favicon responda bien, desde Google Search Console podés solicitar una vez el rastreo de `https://bienamargos.com.ar/`. No hace falta reenviar el sitemap si ya estaba correcto. Google puede tardar varios días en actualizar el icono.

## Notas de seguridad
- **No incluye `uploads/`, `.env` real ni un dump de MySQL**. `public/` contiene sólo recursos estáticos incluidos en el código fuente.
- El ZIP es **código fuente completo**, no una compilación previamente validada en Hostinger. Es necesario realizar el build al desplegar.
- No se han ejecutado pruebas contra tu servidor de producción, ni se han tocado los datos ya publicados.

## Solución de problemas
Si `/favicon.ico` sigue devolviendo 404, confirmá que el release activo ejecutó `npm run build` y que `dist/client/favicon.ico` existe en **ese mismo release**. Revisá si el servicio Node está apuntando a otra carpeta y purgá caché de Hostinger/CDN si corresponde.
