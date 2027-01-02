# Plan de los sitios públicos

Fecha: 01/01/2027. El responsable del proyecto pidió construir los sitios a partir de la cuarta versión de los bocetos: queda tomada como dirección visual. Este plan, sus etapas y las decisiones abiertas están **propuestos**, no aprobados, salvo S1 a S4 y S6 para el institucional.

Bocetos: https://claude.ai/artifact/RL7qjB6WwbzFy4LNTq1ej5, lienzo privado. Funcionamiento de lo construido: [sitios/README.md](sitios/README.md).

## Etapas

| Etapa | Contenido | Estado |
|---|---|---|
| S1 | Base del sitio institucional (estilos, menú, pie, conexión con la API) e Inicio | Construida |
| S2 | Catálogo con buscador y filtros, categorías y ficha de producto | Construida |
| S3 | «Mi pedido»: agregar desde la ficha, cambiar cantidades, datos y envío | Construida |
| S4 | Proyectos, noticias, servicios, sucursales, colores, nosotros y contacto | Construida |
| S5 | Sitio Design: inicio, catálogo, configurador, materiales y pedido | Propuesta |
| S6 | Redirecciones, mapa del sitio, datos estructurados, accesibilidad, rendimiento y diseño | Construida para el institucional. Falta la vista previa desde el panel |

Lo que S5 comparta con el institucional pasa a un paquete recién en ese momento, cuando haya dos usos reales.

## Decisiones abiertas

| Tema | Propuesta | Hace falta |
|---|---|---|
| Tamaños de las fotos | Pedir a Cloudinary el ancho que usa cada lugar. Hoy las miniaturas descargan la foto entera | Cuenta de Cloudinary |
| URLs definitivas | Las de `PAGE_SEGMENTS`, provisorias hasta revisar Search Console | S6 |

## Decisiones tomadas

| Fecha | Decisión |
|---|---|
| 01/01/2027 | El responsable aprobó todos los puntos de la revisión del institucional antes de empezar S5: diseño y movimiento, estilos en un solo lugar, buscadores, rendimiento y accesibilidad |
| 01/01/2027 | El sitio guarda un minuto las respuestas de la API, y hasta una hora la última buena si la API falla |
| 01/01/2027 | Tipografía Archivo con `@fontsource-variable/archivo`, servida desde el propio sitio |
| 01/01/2027 | `marked` 17.0.6 para leer los textos con formato. Es la que usa por dentro el editor del panel: al actualizar uno, revisar el otro |
