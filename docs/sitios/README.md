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
- **Copia de las respuestas:** el sitio guarda en memoria lo que dice la API durante `API_CACHE_SECONDS` (60). Un cambio en el panel tarda hasta un minuto en verse. Si la API falla, sigue usando la última respuesta buena hasta una hora. Lo que alguien busca no se guarda.
- **Límite por visitante:** 300 páginas por minuto y por dirección, con `CLIENT_IP_HEADER`. La API no cuenta las lecturas del sitio si los dos tienen la misma `SITE_KEY`.
- Las páginas salen comprimidas con gzip, salvo en desarrollo.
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
| Noticias | Las cuatro últimas. Sin foto, llevan el dibujo de una ventana | No se muestra |
| Video de la fábrica | Bloque «Video de la fábrica». El reproductor se pide al tocarlo | No se muestra |
| Trayectoria | Bloque «Trayectoria», con foto o video de fondo | Sin fondo cargado, es azul y más baja |
| Preguntas | Las que no son de una categoría | No se muestra |
| Empresas | Todos los logos, con enlace si tienen sitio. Desde nueve avanzan de a uno, con dos segundos de pausa | No se muestra |

## Catálogo
- `/catalogo/` muestra todo y `/catalogo/<categoría>/`, una categoría con sus hijas. Los filtros y la búsqueda van en la dirección: se pueden compartir y funcionan sin JavaScript, con un botón.
- `/catalogo/` abre agrupado por categoría, con cuatro productos de cada una. Al buscar, filtrar u ordenar pasa a ser una sola lista.
- **Barra** (`FilterBar`): queda fija bajo el menú, con la cantidad, un desplegable por filtro, la búsqueda y el orden. En pantallas de menos de 1024 px los filtros y el orden van en una hoja que sube desde abajo. Es el mismo HTML en los dos casos.
- Con JavaScript, `catalog-browser` pide la misma página y reemplaza solo la cantidad, los filtros y los resultados. No hay una segunda forma de armar la lista. La búsqueda se hace mientras se escribe.
- Los filtros son los que devuelve la API (`facets`): línea, estructura, tela y los atributos filtrables. **Solo se muestra el que sirve para achicar la lista** (`lib/catalog-filters.ts`): no aparece si tiene un solo valor, un producto por valor, los mismos productos en todos o si repite las secciones. En el catálogo general no hay filtros.
- Una tarjeta muestra la segunda foto de la galería al pasar el mouse; el navegador la pide recién ahí. Sin foto, lleva el dibujo de la ventana.
- Un filtro que no existe en la lista, o una página pasada de la última, lleva a la dirección sin filtros.
- Lo que alguien busca no se guarda en los registros.

## Ficha de producto
- Se muestra lo que está cargado: fotos, línea, color y tela, combinaciones, ficha técnica, modelos, medidas y ventajas. Lo demás no aparece.
- **Partes:** cada bloque es un componente de `components/product/`. `product-view` envuelve la página y reparte el trabajo entre las clases de `scripts/product-*.ts`: galería, opciones, modelos y pares.
- Al elegir una línea quedan solo sus fotos y sus colores, más los comunes a todas. Al elegir un color, su muestra se suma a las fotos. Lo elegido se escribe en el mensaje de WhatsApp.
- **Textos:** la primera frase de la descripción va bajo el nombre, la segunda destacada y el resto debajo (`lib/product-text.ts`). Si separar el texto perdiera un enlace o una lista, queda entero. Una ventaja que solo nombra una línea del producto no se repite.
- **Modelos** (`lib/product-models.ts`): si todos tienen un ancho con mínimo y máximo, se comparan en una escala y el visitante escribe el ancho de su espacio para ver cuáles entran. Si no, se listan con sus medidas.
- **Medidas:** no se piden en la categoría `muebles`, salvo que el producto las exija (`acceptsMeasures`).
- **Muebles que son el mismo en otro color** (`lib/product-combinations.ts`): siguen siendo productos separados. Se ofrecen juntos si comparten categoría y su única línea, y si cada uno tiene una estructura y una tela. Elegir otro par trae la página de ese producto sin recargar. Un par que no existe se puede consultar, no agregar.
- **Barras:** con el formulario fuera de la pantalla aparece una fija, arriba en la computadora y abajo en el celular.
- La ruta usa la primera categoría del producto, que en el panel es la principal.
- Sin productos relacionados en el panel, se ofrecen otros de la misma categoría.
- Las notas de un modelo reemplazan a sus medidas si ya las dicen todas, con su nombre. Ante la duda se ven las dos.
- Una combinación muestra su precio solo si está disponible, como en las tarjetas.

## Mi pedido
- La ficha agrega el producto con lo elegido, las medidas y la cantidad. El mismo producto con las mismas opciones suma cantidad.
- **En el navegador se guardan solo los productos** (`localStorage`, `scripts/order-store.ts`). Los datos de la persona están en el formulario y se envían; no se guardan ni se registran.
- `/pedido/` tiene tres pasos: productos, datos y comprobante. El navegador envía el pedido directo a la API, para que el límite de envíos sea por visitante y no por sitio.
- **Doble envío:** la `idempotencyKey` se guarda hasta que el pedido llega, también entre pestañas y al recargar. Si la API responde 409, un intento anterior llegó con otro contenido: se usa una clave nueva.
- Si la API rechaza un producto, el pedido lo señala. Si rechaza un dato, señala el campo.
- Al enviar se quita solo lo enviado: lo agregado mientras tanto queda.
- Una combinación define su línea y los colores que trae; los que deja abiertos se siguen eligiendo. Un color que está solo en algunas líneas pide elegir la línea.
- Los textos de presentación y de confirmación salen del bloque «Textos del pedido» del panel.
- Sin JavaScript no hay pedido: la página lo dice y ofrece WhatsApp.

## Otras páginas

| Dirección | Contenido |
|---|---|
| `/proyectos/` y cada obra | Doce por página. La ficha muestra texto, fotos, videos y otras obras |
| `/novedades/` y cada artículo | Las publicaciones de redes también tienen página, con un enlace a la original |
| `/servicios/` y cada servicio | La API los da todos juntos; la página busca el suyo |
| `/sucursales/` y cada una | Solo lo cargado. «Cómo llegar» usa el mapa, la posición o la dirección |
| `/colores/` | Estructura y telas, con su serie |
| `/nosotros/` | Bloque «Quiénes somos», trayectoria, video, empresas y sucursales |
| `/contacto/` | Formulario, bloque «Contacto» y sucursales. El formulario envía directo a la API y no guarda nada en el navegador. Sin JavaScript no se muestra y quedan los demás medios |

`lib/content.ts` tiene lo común: páginas de un listado, extractos y mapas. Una lista paginada usa `loadList`, que manda a la primera página si se pide una que no existe.

## Textos con formato
Usar siempre `RichText.astro`. `lib/rich-text.ts` lee el Markdown y lo pasa a piezas propias, que Astro escribe escapadas: no hay HTML del texto en la página. Un enlace que no sea interno, `http`, `https`, `mailto` o `tel` queda como texto. No usar `set:html`.

## Buscadores
- **Título y descripción:** los del panel. Si faltan, `lib/page-meta.ts` los arma con lo cargado, y los de las páginas fijas están en `lib/page-texts.ts`. Un texto de menos de 50 caracteres no se usa como descripción.
- **Indexación:** solo con `ALLOW_INDEXING=true`. Aun así quedan afuera el pedido, las páginas con error y las listas filtradas.
- **Dirección canónica:** `WEB_URL` más la ruta. Del resto de la dirección solo queda el número de página.
- **Datos estructurados:** `lib/structured-data.ts`, con `JsonLd.astro`. Empresa y sitio en el inicio, ruta en cada página interna, producto, sucursal, noticia y preguntas. Solo dicen lo que está cargado. Un producto no lleva oferta: el precio es de referencia y no se vende en línea. Por eso Search Console puede avisar que falta `offers`, y el producto no tendrá resultado enriquecido: es lo esperado, no hay que inventar una oferta.
- `/sitemap.xml` y `/robots.txt` salen de la API y de la configuración.
- **Redirecciones:** si una página no existe, `middleware.ts` busca la dirección en las cargadas en el panel y responde 301. Sirve también para las que terminan en `.html`.
- **Preguntas por categoría:** si el tema de una pregunta es el nombre de una categoría, aparece en esa categoría y no en el inicio.

## Estilos y movimiento
- Colores, tamaños, espacios, tiempos y niveles se cambian en `theme.css`. Las escalas de Tailwind están quitadas: solo existen esos nombres. `test/styles.test.ts` rechaza un valor escrito a mano en un componente.
- Un título trae su alto, su espaciado y su peso: alcanza con `text-section`.
- `global.css` tiene lo que se repite: `tray` (caja gris sin borde, para filtros, opciones y formularios), `card` (caja con foto y texto), `split` y sus variantes (dos columnas), `shade` (velo bajo un texto sobre una foto), `cover` (comienzo de página que pasa por detrás del menú, solo en el inicio).
- **Velos:** `cover-veil` en la portada y `backdrop-veil` en las demás fotos. Dejan ver la foto donde no hay texto. Al cambiarlos, volver a medir el contraste con una foto blanca, que es el peor caso.
- **Menú:** transparente sobre la portada hasta que la página se mueve (`scripts/moved-page.ts`). Sin JavaScript queda oscuro.
- **Fondo:** blanco en las páginas interiores. El inicio alterna gris y blanco (`isHome` en `Page.astro`).
- **Tamaños:** los del boceto hasta 1920 px de ancho. Después todo crece hasta un 12,5 %.
- **Letra ancha** (`--font-wide`): solo en el título de Design. Es otro archivo, más pesado: se pide cuando el título está por verse (`scripts/wide-letter.ts`).
- `motion.css` tiene todo el movimiento: `reveals` y `uncovers` (aparecer), `drifts` (foto que se mueve más lento que la página), `zooms`, `lifts`, `advances` (flecha), `unfolds` (preguntas) y el paso de una página a otra.
- La clase `js` del documento reserva el lugar de lo que necesita JavaScript antes de dibujar, para que nada salte. Si un archivo no carga, se quita y la página funciona sin él.
- `Picture.astro` recibe `sizes`, el ancho que ocupa. Con Cloudinary el navegador elige el tamaño; con las fotos locales hay uno solo.
- **Bordes curvos:** una sección con foto termina en curva, como la portada. `lib/section-edges.ts` busca el fondo de la que sigue. Entre dos con foto no hay curva. Al sumar una sección al inicio, agregarla a la lista de `pages/index.astro`.
- El rojo es para la acción principal y la línea de los títulos de sección (`SectionTitle`). El azul marino, para la trayectoria, el pie y las noticias sin foto.
- El movimiento es un agregado: sin él la página está completa. Se desactiva si el sistema pide menos movimiento, y lo que se mueve solo se puede pausar.
- Sin JavaScript, las categorías son una lista que se desplaza y los enlaces funcionan.
