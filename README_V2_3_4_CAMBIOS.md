# Bien Amargos / Bien Yerbados — V2.3.4

## Cambios de esta versión

1. **Intro solo en móviles.** A partir de 768 px (tablet/escritorio) se entra directamente a la portada, incluso con `?probar-intro=1`. En dispositivos más angostos se mantiene la intro de la V2.3.3, una vez por sesión, con «Saltar intro», póster de respaldo y ahorro de datos. Se retiraron los archivos de video/imagen específicos de escritorio del paquete. La clave de sesión no se modificó.
2. **Bien Yerbados: «¿Quiénes somos?»** Se reemplazó únicamente su sección «Más que productos, una forma de juntarse». La nueva sección usa el texto exacto recibido y no contiene imágenes. La sección equivalente de Bien Amargos no se alteró. **Nota editorial:** el primer párrafo menciona «Bien Amargos» tal como fue solicitado.
3. **Materos por el mundo.** Se reemplazó «Cada punto tiene una ronda» por los dos textos proporcionados, se mejoró la tarjeta editorial, se incorporó un CTA «Explorar el mapa» y el botón «Sorprendeme» ahora lleva al mapa tras seleccionar un punto. Se mantuvieron la búsqueda, filtros y ubicaciones de Ronda Admin.

## Archivos principales modificados

- `src/lib/brandIntro.ts`
- `src/components/storefront/BrandIntro.tsx`
- `src/components/storefront/EditorialFeature.tsx`
- `src/pages/store/WorldMapPage.tsx`
- `tests/intro.test.ts`
- `package.json`, `package-lock.json` (versión 2.3.4)

## Instalación segura en Hostinger

1. Realizá respaldo de MySQL y de las fotografías en `UPLOAD_DIR` (frecuentemente `$HOME/.bienamargos/uploads`). **No borres uploads.**
2. Usá primero staging. Para instalar la versión completa, extraé el ZIP con `package.json`, `server.js`, `src/` y `public/` en la raíz de la aplicación; no elimines carpetas persistentes de producción.
3. Como alternativa sobre **V2.3.3**, aplicá el ZIP `SOLO_CAMBIOS` respetando los directorios. Este parche contiene solo código, no imágenes ni videos ni base de datos.
4. Con Node.js 22 y las variables de entorno actuales, ejecutá `npm ci`, `npm run build` y reiniciá la aplicación conforme al procedimiento de Hostinger. No uses scripts de seed/demo ni reinicies la base de datos.
5. Probá `https://bienamargos.com.ar/?probar-intro=1` desde PC: debe abrir la home sin intro. Desde un teléfono de menos de 768 px: debe presentar el video una vez o con ese enlace.
6. Comprobá `/yerbados` y `/materos-por-el-mundo` en PC y mobile, y verificá que el mapa y la tienda sigan funcionando.

**No hay migraciones MySQL nuevas.** La actualización no requiere editar fotografías de productos.

## Validación realizada en este entorno

- 32/32 pruebas unitarias (`node --experimental-strip-types --test tests/*.test.ts`).
- Parseo de los archivos TS/TSX cambiados mediante TypeScript, sin errores de sintaxis.
- NO se ejecutó un build integrado Vite ni pruebas visuales de las páginas conectadas a la base de datos: las dependencias del proyecto no están instaladas en este entorno.

No publicar sin probar primero en staging y conservar respaldo para revertir.
