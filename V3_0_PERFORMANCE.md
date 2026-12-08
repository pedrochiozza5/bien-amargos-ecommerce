# V3.0 — rendimiento y medición

## Línea de base disponible

La compilación local final de V3 fue correcta. Vite informó estos tamaños comprimidos aproximados:

| Recurso | gzip aproximado | Interpretación |
| --- | ---: | --- |
| CSS principal | 31.46 kB | Hoja de estilos global. |
| JS principal | 97.79 kB | Runtime y ruta inicial. |
| `motion` diferido | 41.91 kB | Se carga en rutas/componentes que usan animación. |
| mapa Leaflet diferido | 44.74 kB | Se carga para Materos por el Mundo. |
| editor de producto diferido | 14.17 kB | Carga administrativa por ruta. |
| Marketing Studio diferido | 6.76 kB | Se carga solo desde administración. |

Esto no mide LCP, INP, CLS, caché real, TTFB, imágenes de producción ni red móvil. No se declara ningún objetivo de Core Web Vitals como alcanzado sin medición de campo o prueba de laboratorio documentada.

## Decisiones conservadas

- Rutas pesadas del admin, mapa y overlays se cargan de forma diferida.
- El hero prioriza la primera imagen y difiere las restantes.
- La intro cinematográfica se restringe a Bien Amargos móvil, una vez por sesión, con omisión, poster/fallback y respeto por reducción de movimiento.
- Las galerías usan dimensiones/encuadres previsibles para reducir salto visual.
- El catálogo limita la carga inicial y el servidor entrega DTOs de listado más livianos que el detalle.
- Las interacciones de Marketing Studio evitan añadir animaciones continuas al storefront.

## Presupuesto y guardrails V3

- No agregar librerías de UI, calendario o analytics si una implementación local o HTML nativo resuelve la necesidad.
- No convertir fotos existentes de manera destructiva. La derivación/optimización de nuevas imágenes debe conservar el original cuando se use.
- No cargar la interfaz administrativa ni el mapa en home/catálogo.
- No disparar eventos de analítica en un loop ni incluir datos personales.
- No bloquear el checkout o el render de producto esperando un panel de métricas.
- Mantener `prefers-reduced-motion` y evitar animaciones que modifiquen layout.

## Protocolo de medición antes de publicar

1. Elegí una URL real para cada caso: home Amargos, home Yerbados, catálogo con imágenes, ficha con variantes, checkout y Materos.
2. Ejecutá Lighthouse móvil y desktop en staging con caché fría; anotá fecha, región/red, navegador, URL y commit/artefacto.
3. Registrá LCP, INP, CLS, TTFB, total transferido, JS ejecutado y errores de consola. Repetí al menos tres veces y reportá mediana/rango.
4. Verificá la ruta de producto renderizada por servidor con “ver código fuente”, no solo con DOM post-JavaScript.
5. Probá la home móvil con intro activada, omitida, reducida y con video que no carga.
6. Compará con la línea anterior de staging. Una regresión relevante debe investigarse antes de producción.

Objetivos orientativos: LCP ≤ 2.5 s, INP ≤ 200 ms y CLS ≤ 0.1. Son metas, no resultados certificados por este documento.

## Observabilidad mínima

- Consultar `/api/health` después de cada deploy, sin publicar el resultado si expone configuración interna.
- Revisar logs de Fastify por 5xx, carga de archivos, error de migración, cron y creación de pedido.
- Usar los eventos comerciales para detectar embudos rotos, no para inferir una venta confirmada.
- Conservar ventanas de logs y snapshots de errores de acuerdo con la política del negocio; no registrar PII adicional para diagnóstico de front-end.
