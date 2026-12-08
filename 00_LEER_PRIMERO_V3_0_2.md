# Bien Amargos V3.0.2 — Yerbin y geografía del mapa

Base: ZIP completo V3.0.1. Se conservan los cambios anteriores, el avatar del asistente y la base de datos.

## Despliegue
- Respaldar MySQL y el almacenamiento de imágenes (UPLOAD_DIR o ~/.bienamargos/uploads). Conservar variables de entorno y Node.js 22.
- Publicar este proyecto completo. `npm ci`, `npm run build`, reiniciar la aplicación con el procedimiento de Hostinger habitual.
- No ejecutar db:init sobre una base existente. No hay tablas ni columnas nuevas para V3.0.2; si no se aplicó V3.0, aplicar primero su migración documentada.

## Corregir los puntos existentes
1. Ingresar a Ronda Admin > Materos por el mundo.
2. Guardar cualquier edición abierta. Pulsar **Clasificar países y provincias** y aceptar la confirmación.
3. Mantener abierta la pantalla hasta terminar los lotes. Ver el resultado; los pendientes se pueden completar manualmente.
4. Verificar las estadísticas y filtros en la página pública. No borrar ni reimportar el mapa existente.

El botón reclasifica puntos con origen google_my_maps (incluye KML del importador existente), incluso si tenían país/provincia previamente. Solo se corrigen esos dos campos cuando se identifica una región inequívoca dentro de los límites disponibles; cuando solo se identifica país y ambos campos estaban vacíos, se completa el país. No se cambian coordenadas, nombre, ciudad, descripción, fotos, visibilidad, orden ni puntos creados manualmente. Si falla una consulta, se conserva el dato anterior, salvo el completado parcial descrito, y se reporta el punto como pendiente. El recuento de pendientes puede incluir actualizaciones parciales. No sumar pendientes y actualizados como categorías excluyentes.

Los nuevos KML reciben país aproximado cuando es posible. Ejecutar el mismo botón al finalizar una importación para reconocer provincias/estados y revisar países. Las regiones se cuentan por combinación país + provincia; los puntos sin país quedan en Todos, no en Exterior. No se infieren ciudades.

## Fuentes y limitaciones
- Natural Earth 1:110m (dominio público), geometrías simplificadas distribuidas con el código: https://www.naturalearthdata.com/. No es una base catastral; islas pequeñas, costas y fronteras pueden requerir revisión manual. No se asigna el país más cercano a una coordenada no ubicada.
- Georef Argentina: https://www.argentina.gob.ar/georef/descarga-de-la-base-completa; descarga provincial oficial desde https://apis.datos.gob.ar/georef/api/v2.0/provincias.geojson.
- geoBoundaries ADM1 gbOpen: https://www.geoboundaries.org/api.html; límites públicos y atribución según licencia de cada fuente. Se consulta solo un código de país, no las coordenadas de los clientes. Descargas acotadas y caché temporal por país. Se utiliza una fuente alternativa para Argentina si Georef no está disponible. La clasificación de provincias depende de conectividad saliente desde el servidor y disponibilidad de las fuentes. La UI muestra pendientes si no se puede verificar un punto. Revisar manualmente territorios dudosos.

## Verificación
- Pruebas unitarias de geometría, países, contadores y clasificación con respuesta simulada de Georef, más las cuatro pruebas KML existentes: 8 aprobadas.
- Typecheck aislado de los módulos geográficos y pruebas; revisión de sintaxis/transpilación de archivos cambiados.
- El entorno no permite resolver DNS externo para instalar dependencias o consultar fuentes geográficas. Pendiente: build completo en Hostinger, descarga real de límites, verificación del endpoint con MySQL y de los puntos de producción.
