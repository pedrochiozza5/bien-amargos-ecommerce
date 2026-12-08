# V3.0 — plan de QA y evidencia de release

## Estado de evidencia local

| Prueba | Estado en la copia auditada |
| --- | --- |
| `npm run typecheck:web` + `npm run build` | Aprobadas sobre el release final. |
| `npm test` | 47 pruebas aprobadas sobre V3. Cubre KML, galerías, precios de variantes, promociones, compatibilidad V2, zona horaria comercial, SEO/redirects, intro y mensajes WhatsApp. |
| `npm run test:e2e` | Pendiente en este entorno: no se ejecutó Chromium durante este hotfix. |
| Producción/Hostinger | Pendiente: no hay credenciales, DB ni uploads productivos en el ZIP. |

## Smoke test de compatibilidad V2

Antes de aplicar V3.0, una base V2.4.3 debe responder catálogo y banners sin 5xx, permitir carrito y crear un pedido con stock y WhatsApp. En este modo no se prueban campañas, promociones, analítica comercial ni deduplicación SHA-256: se habilitan después de la migración versionada.

## Puerta de calidad local

Ejecutar sobre el mismo árbol que se empaqueta:

```bash
npm run typecheck:web
npm run build
npm test
npm run test:e2e
npx --no-install tsx scripts/preflight.ts
```

Si se cuenta con base staging:

```bash
npx --no-install tsx scripts/preflight.ts --db
npx --no-install tsx scripts/migrate.ts --verify
```

No marque un resultado como aprobado si solo se ve la pantalla: verificá respuesta HTTP, datos persistidos y comportamiento al recargar.

## Matriz funcional

| Área | Casos obligatorios |
| --- | --- |
| Home de ambas marcas | `/` y `/yerbados`; identidad correspondiente, hero configurable, categorías/productos, banners activos y fallback de imagen. |
| Intro móvil | 320/375/390/430 px; se muestra una vez por sesión solamente en Bien Amargos, se puede omitir, respeta `prefers-reduced-motion`, no aparece desktop ni bloquea si falla el video. |
| Catálogo | Búsqueda, categoría, stock, orden, tarjetas sin salto de layout, teclado, touch, estados vacíos/error. |
| Ficha y variantes | Cambio de variante altera foto/precio/stock correctos; no mezcla galerías; cantidad no supera stock; producto sin foto sigue legible. |
| Carrito/checkout | Carrito mixto conserva líneas; total visual se reconcilia con la API; reserva, WhatsApp, expiración/cancelación y restock ocurren una sola vez. |
| Promociones | Producto, variante y categoría elegibles/no elegibles; porcentaje, monto fijo, precio fijo, mínimo, prioridad y no acumulación; el servidor rechaza un importe cliente manipulado; el pedido conserva snapshot. |
| Marketing Studio | Crear borrador, duplicar, editar, publicar, pausar, archivar y programar campaña; una campaña futura no aparece antes y una vencida deja de mostrarse sin sesión admin; banners desktop/mobile y CTA en preview. |
| Analítica | Visualización de campaña, clic de banner, vista de producto, agregado, inicio checkout y clic WhatsApp; no se almacenan nombre, teléfono, email, dirección o IP. |
| Productos/Admin | Alta/edición de producto simple y con variantes, borrador, cambios sin guardar, permisos por rol y alcance de marca. |
| Multimedia | Lote, progreso/errores, vínculo de imagen, prevención de borrar imagen en uso, duplicado por SHA-256 si corresponde, imágenes históricas disponibles. |
| Pedidos/stock | Roles `superadmin`, `manager`, `operator`; transición válida/inválida, cancelación, historial/auditoría, stock bajo. |
| Materos/KML | Mapa carga; crear/editar/borrar; KML completo importa puntos sin duplicarlos; KML NetworkLink bloqueado devuelve error claro, no falsa confirmación. |
| SEO | `/sitemap.xml`, `/robots.txt`, canonical, OG, JSON-LD de producto, 404, favicon y redirecciones `.php`, `/tienda`, `/enyerbados`. |
| Seguridad | Sin secretos en respuesta/logs, cookie segura en producción, endpoints admin devuelven 401/403 correctos, carga rechaza tipo/tamaño inválidos, cron rechaza secreto ausente. |

## Matriz visual y de accesibilidad

Probar 320, 375, 390, 430, 768, 1024, 1440 y 1920 px, tanto en orientación normal como horizontal cuando aplique.

- Recorrido completo solo con teclado: foco visible, orden coherente, Escape cierra overlays y no hay trampa de foco.
- Touch: targets críticos ≥ 44 px, swipe en galería/carruseles, drawer y filtros sin overlays atrapados.
- Mouse: hover no es la única forma de descubrir ni ejecutar una acción.
- Zoom navegador 200%: no corta acciones de compra ni el formulario de checkout.
- Movimiento reducido: desactiva autoplay/motion no esencial sin eliminar controles.
- Lectura con lector de pantalla: headings, labels de inputs, alternativas de imágenes y estado de stock/errores comprensibles.

## Smoke test posterior al despliegue

1. Abrí `/api/health` y verificá que el proceso y la DB respondan sin exponer secretos.
2. Abrí home, catálogo, producto con variante y Materos en incógnito.
3. Iniciá sesión con un usuario de staging o rol mínimo; confirmá restricciones de permisos.
4. Creá una campaña de prueba de cinco minutos con banner no público, programala y verificá inicio/finalización sin dejar el panel abierto.
5. Hacé un pedido de prueba contra WhatsApp/stock de staging; corroborá reserva y una sola restitución al cancelar o vencer.
6. Revisá logs por errores 5xx, carga de imagen y cron. No copies logs con PII al ticket de release.

Registrar para cada caso: ambiente, navegador/dispositivo, usuario/rol de prueba, hora en Argentina, resultado, URL y evidencia mínima. Un fallo crítico de stock, seguridad, pago/WhatsApp, datos o SEO indexable bloquea la publicación.
