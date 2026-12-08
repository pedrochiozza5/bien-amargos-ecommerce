# Informe de ingeniería — V2.2 Product Studio Pro

**Base:** V2.1 Product Studio. **Alcance:** editor de productos, imágenes, variantes, catálogo y galería de producto. **Estado:** fuente preparada para staging; no desplegada en producción.

## Diagnóstico (capturas del Mate Indio)

El administrador encuadraba una fotografía en 1:1 con zoom 134%, posición (41,69). La ficha desktop la mostraba en un marco ancho de altura dependiente de la pantalla, reutilizando el mismo zoom y un `translate()` adicional. La vista previa a la derecha era principalmente una tarjeta cuadrada. Por eso la fotografía parecía correcta en el panel, pero la ficha mostraba un recorte severo.

## Resolución implementada

1. Unificar cálculo de imagen en `imagePresentation.ts` y representación en `ProductImage`.
2. Crear `imageContexts` por asociación (catálogo, desktop, mobile), con metadatos independientes.
3. Ajustar fotografías directamente en un marco de la proporción de destino.
4. Sustituir el preview lateral por un modal con tres contextos.
5. Estabilizar proporciones de galería pública.
6. Resolver primera variante de forma coherente y sin preselecciones implícitas en productos multiopción.
7. Agregar migración MySQL no destructiva.

## Validaciones ejecutadas

- 24 pruebas de lógica: OK.
- 91 fuentes TS/TSX: parseo de sintaxis OK.
- 6 consultas SQL de escritura relevantes: cantidad de `?` = cantidad de argumentos.
- Sin build ni pruebas de navegador por restricciones de dependencias en el entorno. No hay evidencia suficiente para certificar pixel-perfect en dispositivos reales.

## Próxima validación en staging

Comprobar el Mate Indio a 390 y 1440 px; cambiar zoom en los tres contextos, guardar y recargar; probar la tarjeta, la galería desktop y mobile. Luego crear un producto nuevo con tres colores y una galería propia por variante, editar, duplicar, dejar una sin stock, abrir y finalizar compra por WhatsApp sin alterar inventario. Repetir sobre Bien Yerbados.
