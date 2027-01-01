# Sitios públicos: cómo funcionan

Por ahora, solo el institucional (`apps/web`). El plan y lo que falta decidir están en [35-plan-sitios.md](../35-plan-sitios.md).

## Estructura de `apps/web/src`

| Carpeta | Qué contiene |
|---|---|
| `pages/` | Una página por dirección. Pide los datos y arma la pantalla |
| `layouts/Page.astro` | Marco común: cabecera del documento, menú y pie |
| `components/` | Piezas compartidas. `home/` tiene una por cada sección del inicio |
| `lib/` | Conexión con la API y reglas, sin HTML |
| `scripts/` | Comportamiento en el navegador, como elementos propios (`category-carousel` y otros) |
| `styles/` | `theme.css` con los valores, `motion.css` con el movimiento |

## Datos
- `readSite` pide el contenido público, lo valida con `@repo/schemas` y devuelve `null` si falla. El error queda en el registro.
- **Una sección sin contenido no se muestra.** No se completa con textos supuestos.
- Si faltan los textos del sitio o las categorías, el inicio responde 503 con un aviso, para que un buscador no guarde una página incompleta.
- `/health/` dice que el proceso vive y tiene sus variables. No depende de la API.

## Dependencias
Una librería que usa el servidor va en `dependencies`, no en `devDependencies`: Astro no la incluye en la compilación y la imagen de Docker solo instala las primeras. Los paquetes `@repo/*` sí se incluyen. Las pruebas de navegador no detectan ese error; hay que construir la imagen.

## Inicio

| Sección | De dónde sale | Si falta |
|---|---|---|
| Portada | Bloque «Portada». Con video propio, se reproduce sin sonido sobre la imagen | Título y botones predeterminados |
| Categorías | Las principales con productos. Con tres o más destacadas, solo esas | Sin foto, usa la de uno de sus productos |
| Aluplast Design | Bloque «Presentación de Design» | No se muestra |
| Proyectos | Hasta nueve con foto, primero los destacados | No se muestra |
| Reseñas | Las tres primeras con texto | No se muestra |
| Noticias | Las cuatro últimas | No se muestra |
| Video de la fábrica | Bloque «Video de la fábrica». El reproductor se pide al tocarlo | No se muestra |
| Trayectoria | Bloque «Trayectoria» | No se muestra |
| Preguntas | Todas las publicadas | No se muestra |
| Empresas | Todos los logos. Se mueven a partir de 16 | No se muestra |

## Catálogo
- `/catalogo/` muestra todo y `/catalogo/<categoría>/`, una categoría con sus hijas. Los filtros y la búsqueda van en la dirección: se pueden compartir y funcionan sin JavaScript, con un botón.
- Con JavaScript, `catalog-browser` pide la misma página y reemplaza solo la búsqueda, los filtros y los resultados. No hay una segunda forma de armar la lista.
- Los filtros son los que devuelve la API (`facets`): línea y los atributos filtrables. Uno que no existe en la lista, o una página pasada de la última, lleva a la dirección sin filtros.
- Lo que alguien busca no se guarda en los registros.

## Ficha de producto
- Se muestra lo que está cargado: fotos, línea, color y tela, combinaciones, ficha técnica, modelos, medidas y ventajas. Lo demás no aparece.
- Al elegir una línea quedan solo sus fotos y sus colores, más los comunes a todas. Lo elegido se escribe en el mensaje de WhatsApp.
- La ruta usa la primera categoría del producto, que en el panel es la principal.
- Sin productos relacionados en el panel, se ofrecen otros de la misma categoría.
- Las notas de un modelo reemplazan a sus medidas si ya las dicen todas, con su nombre. Ante la duda se ven las dos.
- Una combinación muestra su precio solo si está disponible, como en las tarjetas.

## Textos con formato
Usar siempre `RichText.astro`. `lib/rich-text.ts` lee el Markdown y lo pasa a piezas propias, que Astro escribe escapadas: no hay HTML del texto en la página. Un enlace que no sea interno, `http`, `https`, `mailto` o `tel` queda como texto. No usar `set:html`.

## Estilos y movimiento
- Los colores, tamaños y formas se cambian en `theme.css`. Las escalas de Tailwind están quitadas: solo existen esos nombres.
- El rojo es para la acción principal. El azul marino, para la trayectoria, el pie y las noticias sin foto.
- El movimiento es un agregado: sin él la página está completa. Se desactiva si el sistema pide menos movimiento, y lo que se mueve solo se puede pausar.
- Sin JavaScript, las categorías son una lista que se desplaza y los enlaces funcionan.
