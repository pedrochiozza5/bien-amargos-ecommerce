# Manual administrativo V3.0

## Antes de publicar contenido

Trabajá siempre con la marca correcta seleccionada y revisá la vista pública en otra pestaña. El panel aplica permisos y alcance de marca, pero no reemplaza la revisión comercial de precio, stock, texto, imagen y fecha.

## Marketing Studio

### Campañas

1. Abrí **Marketing Studio** y creá una campaña con nombre interno claro (por ejemplo, `Navidad 2026 · Amargos`).
2. Elegí la marca o ambas si la campaña realmente aplica a las dos identidades.
3. Definí tipo, descripción, prioridad y destino comercial si corresponde.
4. Cargá inicio y fin en horario de Argentina. Las fechas se interpretan como `America/Argentina/Buenos_Aires`; no conviertas manualmente a UTC.
5. Guardá como borrador y revisá la vista previa con arte mobile y desktop.
6. Asociá productos o categorías únicamente cuando correspondan a la campaña. Una asociación no cambia su stock ni su precio por sí sola.
7. Publicá cuando el contenido esté revisado. Una campaña programada se vuelve elegible por hora del servidor; no requiere que alguien tenga el panel abierto.
8. Pausá o archivá cuando sea necesario. Archivar conserva historial y métricas; no borres una campaña usada para una venta.

Una campaña futura no debe verse antes de su inicio y una vencida no debe seguir visible. Si ocurre, pausala, verificá las fechas/estado y reportá el incidente antes de editar precios.

### Banners

- Usá una imagen editorial desktop y, cuando sea posible, una versión mobile. Revisá el encuadre en ambos formatos.
- Mantené texto breve, CTA claro y destino válido (`/producto/...`, `/catalogo...` o HTTPS confiable).
- Vinculá el banner a una campaña para heredar su calendario o asignale fechas específicas cuando sea una pieza independiente.
- Un banner oculto, en borrador, fuera de fecha o con campaña no publicable no se entrega al storefront.
- Nunca uses `javascript:`, datos incrustados ni enlaces de administración como CTA.

### Promociones

Una promoción se calcula en el servidor cuando se reserva el pedido. El precio que figura en el carrito puede actualizarse si cambian reglas, elegibilidad o vigencia antes de confirmar.

1. Creá la promoción en borrador y elegí tipo: porcentaje, monto fijo o precio promocional.
2. Definí valor, precio mínimo, prioridad, si puede acumularse y ventana de vigencia.
3. Limitá la elegibilidad a productos, variantes o categorías cuando no sea una oferta global.
4. Verificá una opción elegible y otra no elegible; probá también stock bajo y una variante distinta.
5. Publicá recién después de verificar el cálculo mostrado por el backend y la vista de pedido.

Reglas operativas:

- No anunciés descuento si no existe una regla publicada y vigente.
- La prioridad decide qué regla se aplica primero; la acumulación solo debe habilitarse si el equipo comercial lo aprobó.
- Un precio mínimo impide que la regla reduzca el importe por debajo del valor configurado.
- No edites retroactivamente una promoción para “corregir” un pedido ya generado: cada línea conserva un snapshot de su contexto comercial.

### Calendario y métricas

El calendario ordena campañas y promociones por fechas efectivas. La actividad se registra sin datos personales: visualización de campaña, clic de banner, visita de producto, agregado al carrito, inicio de checkout y clic a WhatsApp.

Métricas no equivalen automáticamente a pedidos confirmados. Para facturación y ventas, usá los reportes de pedidos y estados reales.

## Product Studio

- Completá general, comercialización, variantes/stock, fotos, visibilidad y SEO antes de publicar.
- En productos con variantes, asigná SKU único y foto principal de cada variante. Cambiar una variante no debe reutilizar por accidente la galería de otra.
- Utilizá borrador o producto inactivo para preparar cambios. Verificá card/ficha en mobile y desktop antes de activarlo.
- La conversión de producto con variantes requiere confirmación. Nunca la uses como una forma de “limpiar” opciones históricas sin revisar pedidos y stock.

## Media Studio

- Subí formatos permitidos y revisá progreso/resultado individual. Si un lote falla parcialmente, identificá cada archivo antes de repetirlo.
- Agregá alt descriptivo cuando la imagen comunique contenido útil.
- Usá la biblioteca para reutilizar una foto; la huella SHA-256 puede detectar archivo idéntico sin eliminar la referencia existente.
- Antes de eliminar, abrí los usos. Una imagen referenciada por producto, variante, categoría, banner, campaña o Materos no debe eliminarse.
- Nunca borres manualmente archivos dentro de la carpeta persistente de uploads desde el servidor.

## Pedidos, stock y WhatsApp

- El pedido reserva stock al generarse; WhatsApp es la continuación de la coordinación, no una señal de pago automático.
- Usá las transiciones permitidas y registrá notas internas cuando cambia la situación del pedido.
- Cancelar o dejar vencer una reserva debe restituir stock una vez. Si el número cambia dos veces, detené la operación y revisá auditoría antes de compensar manualmente.
- Los ajustes manuales requieren causa clara. No uses stock negativo como sustituto de una investigación.

## Materos por el Mundo

El KML completo importa puntos propios en forma repetible. Un KML que solo contiene `NetworkLink` requiere que Google My Maps permita el acceso/exportación; si falla, obtené el KML completo sin mantener enlace de red. No hay que crear puntos ficticios para “completar” el mapa.

## Incidentes

1. No ejecutes scripts de seed, resets, `DROP`, `TRUNCATE` ni borrados masivos.
2. Guardá URL, hora Argentina, rol, pasos de reproducción y captura sin datos personales.
3. Pausá la campaña/promoción si puede causar un precio incorrecto.
4. Para stock, checkout, seguridad, uploads o SEO crítico, detené la publicación y seguí [V3_0_MIGRATION.md](./V3_0_MIGRATION.md).
