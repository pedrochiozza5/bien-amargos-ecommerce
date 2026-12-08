# Rollback seguro — Bien Amargos V4.1

**No aplicar a producción sin staging y respaldo.** Esta versión NO tiene migración MySQL.

1. Exportar previamente MySQL, resguardar `uploads/` persistente y el entorno Node/VAPID actual; identificar el release efectivo (revisar git SHA o copia exacta del ZIP de producción).
2. Desplegar V4.1 en staging y registrar resultados de pruebas y URL base. Verificar que PUBLIC_URL = https://bienamargos.com.ar solo para producción; usar dominio de pruebas apropiado en staging.
3. Para revertir: restaurar exactamente el release anterior V3.0.14.1 (si era el desplegado), reconstruir y reiniciar Node.js. **No reinicializar ni restaurar MySQL innecesariamente**: V4.1 no escribió en esquema ni datos.
4. Mantener uploads y credenciales persistentes. No regenerar VAPID.
5. Si existieran cambios de catálogo en el intervalo, el rollback de código no debe revertir esos datos.
6. Confirmar rutas comerciales, notificaciones, metadata y servidor en estado saludable, y limpiar cualquier caché de HTML de edge/CDN si se configuró externamente.

## Puerta de salida para V4.2/V4.3

Validar datos estructurados en URLs reales, vendedor legal y políticas por marca; obtener respuestas originales para guías de mate, fotografías propias, autores y revisiones antes de publicar contenido editorial.
