# Bien Amargos V3.0.12 — Footer CZ TECNO + WhatsApp

## Cambios
- Crédito discreto al pie de Bien Amargos y Bien Yerbados: «Diseño y desarrollo por CZ TECNO».
- Enlace a Instagram: https://www.instagram.com/cz.tecno/ (independiente de los perfiles comerciales configurados en el administrador).
- Nuevo ícono de teléfono dentro de burbuja en el botón de WhatsApp. Sustituye al ícono genérico `MessageCircle`; incluye mejor contraste sobre el footer oscuro.
- Etiquetas accesibles, foco de teclado y enlaces externos seguros.
- No se modificaron pedidos, productos, rutas, base de datos ni imágenes.

## Archivos modificados
- `src/components/storefront/Footer.tsx`
- `src/components/storefront/WhatsAppIcon.tsx` (nuevo)
- `src/styles.css`
- `package.json` (versión 3.0.12)

## Cómo cambiar el Instagram del desarrollador
En `src/components/storefront/Footer.tsx`, modificá `DEVELOPER_INSTAGRAM`.
El Instagram de Bien Amargos o Bien Yerbados se sigue configurando por separado desde Ronda Admin.

## Instalación Hostinger
1. Respaldá archivos y variables de entorno. Conservá MySQL y `uploads`.
2. Subí el proyecto al entorno de prueba con Node.js 22.
3. Ejecutá `npm ci` y `npm run build`.
4. Desplegá y comprobá las dos marcas tanto en PC como en celular.
5. Verificá los tres enlaces del footer: Instagram comercial, WhatsApp y CZ TECNO.

**No se requiere SQL nuevo.**

## Validación en este entorno
- Sintaxis de los dos componentes TSX: verificada con TypeScript `transpileModule`.
- Comprobaciones estáticas de enlaces, atributos y cambios: aprobadas.
- Compilación completa de React y pruebas de navegador en Hostinger: no ejecutadas (dependencias del proyecto no instaladas aquí).
