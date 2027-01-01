# Plan de los sitios públicos

Fecha: 01/01/2027. El responsable del proyecto pidió construir los sitios a partir de la cuarta versión de los bocetos: queda tomada como dirección visual. Este plan, sus etapas y las decisiones abiertas están **propuestos**, no aprobados, salvo S1 a S4.

Bocetos: https://claude.ai/artifact/RL7qjB6WwbzFy4LNTq1ej5, lienzo privado. Funcionamiento de lo construido: [sitios/README.md](sitios/README.md).

## Etapas

| Etapa | Contenido | Estado |
|---|---|---|
| S1 | Base del sitio institucional (estilos, menú, pie, conexión con la API) e Inicio | Construida |
| S2 | Catálogo con buscador y filtros, categorías y ficha de producto | Construida |
| S3 | «Mi pedido»: agregar desde la ficha, cambiar cantidades, datos y envío | Construida |
| S4 | Proyectos, noticias, servicios, sucursales, colores, nosotros y contacto | Construida |
| S5 | Sitio Design: inicio, catálogo, configurador, materiales y pedido | Propuesta |
| S6 | Redirecciones, mapa del sitio, datos estructurados, vista previa, accesibilidad y rendimiento | Propuesta |

Lo que S5 comparta con el institucional pasa a un paquete recién en ese momento, cuando haya dos usos reales.

## Decisiones abiertas

| Tema | Propuesta | Hace falta |
|---|---|---|
| Guardar respuestas de la API | Un minuto en la memoria del sitio. Hoy cada visita al inicio hace unos 20 pedidos a la API, y todas salen de la dirección del sitio, con un solo límite de 1200 por minuto | Antes de publicar |
| Tamaños de las fotos | Pedir a Cloudinary el ancho que usa cada lugar. Hoy las miniaturas descargan la foto entera | Cuenta de Cloudinary |
| URLs definitivas | Las de `PAGE_SEGMENTS`, provisorias hasta revisar Search Console | S6 |

## Decisiones tomadas

| Fecha | Decisión |
|---|---|
| 01/01/2027 | Tipografía Archivo con `@fontsource-variable/archivo`, servida desde el propio sitio |
| 01/01/2027 | `marked` 17.0.6 para leer los textos con formato. Es la que usa por dentro el editor del panel: al actualizar uno, revisar el otro |
