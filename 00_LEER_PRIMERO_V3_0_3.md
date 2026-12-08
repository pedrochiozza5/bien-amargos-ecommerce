# Bien Amargos V3.0.3

Base: V3.0.2 Yerbin y mapa.

- Eliminado el bloque «La próxima ronda empieza con una elección» de las fichas de producto, junto con su componente y CSS exclusivo.
- Eliminado el enlace público «Acceso privado» del footer compartido de ambas marcas.
- El acceso administrativo sigue disponible en /admin/login; no se alteró la autenticación.
- No hay migraciones nuevas. Conservar MySQL, almacenamiento persistente de imágenes y variables de entorno.

Desplegar como actualización de la aplicación Node.js 22 de Hostinger. Ejecutar npm ci y npm run build. No reinicializar la base de datos.

Validación local: revisión de diferencias y sintaxis TSX; no se ejecutó un build completo con dependencias instaladas.
