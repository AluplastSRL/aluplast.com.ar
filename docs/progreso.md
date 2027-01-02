# Progreso

## 02/01/2027: ficha de producto nueva (S11)

- El responsable aprobó el boceto y se pasó al sitio. Cómo funciona, en `docs/sitios/README.md`.
- **Fotos** con flechas, miniaturas y pantalla completa. **Línea y color** con sus muestras: al elegir un color, su muestra aparece entre las fotos.
- **Modelos** en una escala de anchos: se escribe el ancho del espacio y se marcan los que entran.
- **Muebles:** estructura y tela se eligen por separado y llevan al producto que las tiene. No se fusionó ninguno. Ya no piden medidas.
- **Barra fija** para agregar al pedido cuando el formulario no está a la vista.
- **Datos de prueba, a confirmar por Aluplast** (`docs/36`): los 16 colores en las 14 puertas y ventanas, y las tres líneas en Puerta Pivotante. Las líneas de las otras 13 salen de lo publicado.
- **API y base:** sin cambios ni migraciones.
- **Revisión independiente:** doce hallazgos, corregidos. Los principales: al cambiar de tela y agregar enseguida, el pedido podía llevar el mueble anterior; una combinación sin línea ofrecía colores que el pedido rechazaba; y la comparación de modelos podía ocultar medidas y notas.
- **Evidencia:** lint, controles, tipos, unitarias, build, integración (181 pruebas) y 50 pruebas de navegador aprobadas. La imagen de Docker del sitio se construye. Vista de 320 a 1440 px, y sin JavaScript.
- **Sin verificar:** Firefox, Safari, teléfonos reales y lector de pantalla.
- **Por decidir:** el boceto muestra cada color también en un perfil y en una casa. Para eso hacen falta dos fotos nuevas por color en la base y en el panel.

## 02/01/2027: catálogo nuevo (S10)

- El responsable aprobó el boceto y se pasó al sitio. Cómo funciona, en `docs/sitios/README.md`.
- **Categorías** arriba, con foto, y las secciones de cada una debajo. **Barra de filtros** fija bajo el menú, en lugar del panel lateral; en el celular es una hoja que sube desde abajo. La búsqueda muestra resultados mientras se escribe.
- **Tarjetas** más limpias: foto, nombre y una flecha. Al pasar el mouse muestran la segunda foto. Las que no tienen foto llevan el dibujo de la ventana.
- **Catálogo general** agrupado por categoría, con cuatro productos de cada una. Un enlace al final lleva a la lista completa.
- **Filtros:** solo aparecen los que achican la lista. «Estructura» y «Tela» salen de los colores de cada producto. «Apertura» se lee del nombre y está solo en los datos de prueba: falta que Aluplast la confirme (`docs/36`).
- **API:** `structure` y `fabric`, filtros repetibles, `total` en cada filtro y segunda foto en las tarjetas. Sin migraciones.
- **Revisión independiente:** ocho hallazgos en el código, corregidos. Los principales: la búsqueda podía quedar con resultados de un texto ya borrado, y la hoja del celular dejaba pasar el foco a lo que tapaba.
- **Mediciones**, en celular con red y procesador limitados: contenido principal del catálogo en 0,9 s o menos y saltos de 0,001. Con un filtro elegido, 1,9 s, porque lo principal pasa a ser una foto.
- **Evidencia:** lint, controles, tipos, unitarias, build, integración (180 pruebas) y 46 pruebas de navegador aprobadas. La imagen de Docker del sitio se construye.
- **Sin verificar:** Firefox, Safari, teléfonos reales y lector de pantalla.

## 02/01/2027: cambios del inicio pedidos por el responsable (S9)

- **Empresas:** avanzan de a una, con dos segundos de pausa. La del centro es más grande y a color, las dos de al lado a mitad de color y el resto en gris. Botón de pausa con ícono, y enlace al sitio de cada empresa (27 de 36 encontrados).
- **Noticias:** nueva composición con fotos. Las publicaciones de redes tienen página propia, con enlace a la original. Migración `0003_news_pages`: toda novedad tiene dirección. El panel permite cargarles fotos.
- **Trayectoria:** más alta, con foto o video de fondo que se elige en el panel y que se mueve más lento que la página.
- **Preguntas:** diez, redactadas con datos publicados por Aluplast. Faltan validar (`docs/36`).
- **Detalles:** franja oscura detrás de las miniaturas de obras, curvas entre secciones, títulos más gruesos con línea roja, WhatsApp en verde con su símbolo, redes con íconos en una línea y botón para volver arriba desde el 20 % de la página.
- **Datos locales:** tres noticias llevan fotos del catálogo solo para ver el diseño; no son las de esas publicaciones. También se cargaron localmente las preguntas, los datos de las empresas y la foto de la planta.
- **Revisión independiente:** ocho hallazgos, corregidos. El principal: con el teclado, el foco caía en logos fuera de la pantalla; ahora el logo enfocado va al centro. Se agregó una prueba de la migración con datos anteriores.
- **Mediciones**, en celular con red y procesador limitados: contenido principal del inicio en 0,7 s y saltos de 0,001 al recorrerlo. Contraste medido con fotos blancas de 320 a 2560 px.
- **Evidencia:** lint, controles, tipos, unitarias, build, integración (179 pruebas) y 41 pruebas de navegador aprobadas. La imagen de Docker del sitio se construye.
- **Sin verificar:** Firefox, Safari, teléfonos reales, lector de pantalla y un video real de fondo en Trayectoria.
- **Bloqueo:** las fotos originales de Facebook ya no se pueden descargar. Hacen falta los archivos o el acceso a la cuenta.

## 02/01/2027: el sitio institucional vuelve a los bocetos (S8)

- El responsable marcó que el diseño se había alejado de los bocetos. Se compararon lado a lado inicio, catálogo, ficha y pedido, y se corrigieron las diferencias. Las páginas sin boceto siguen el mismo estilo.
- **Causas:** en pantallas de más de 1600 px todo crecía hasta un 25 %; el título de la portada usaba un ancho mayor; los velos tapaban las fotos; el menú quedaba negro en algunos navegadores; y las páginas interiores tenían fondo gris con cajas con borde.
- **Cambios:** tamaños del boceto, portada y menú transparentes, buscador en el menú, fondo blanco con paneles grises, tarjetas con «Ver y cotizar», descripción bajo el nombre del producto, pasos y resumen del pedido, y letra ancha en el título de Design.
- **Diferencias que dependen de los datos:** las noticias se ven como lista mientras no tengan foto; faltan las reseñas, el video de fábrica y las preguntas reales. Las fotos de obras miden 1100 x 600 px: para la portada hacen falta originales más grandes.
- **Datos locales:** la portada de desarrollo usa el texto del boceto y la foto de una obra, y se cargaron las cifras de trayectoria de `docs/32`. No afecta a otros ambientes.
- **Accesibilidad:** contraste medido con una foto blanca de fondo, de 320 a 2560 px. El ancho de 320 px no desborda, tampoco con productos en el pedido (antes sí).
- **Mediciones**, en celular con red y procesador limitados: contenido principal del inicio en 0,5 s (antes 0,8 s) y saltos de 0,023 o menos en 13 páginas.
- **Revisión independiente:** cinco hallazgos y dos problemas anteriores, todos corregidos.
- **Evidencia:** lint, controles, tipos, unitarias, build, integración (178 pruebas) y 40 pruebas de navegador aprobadas.
- **Sin verificar:** Firefox y Safari después de estos cambios, teléfonos reales y lector de pantalla.

## 01/01/2027: consultas, límite por visitante y Safari (S7)

- El responsable aprobó cuatro puntos: repaso visual, Safari, límite de la API y formulario de contacto.
- **Consultas:** formulario en Contacto, tabla `inquiries` (migración `0002`), rutas en la API y sección del panel para administradores y comerciales, con estado nueva o respondida. Detalle en `docs/backend/consultas.md`. El correo de aviso queda pendiente hasta conectar Brevo.
- **Límite:** el sitio se identifica ante la API con `SITE_KEY` y limita a cada visitante a 300 páginas por minuto. Con la clave, `CLIENT_IP_HEADER` es obligatoria en el sitio. Comprobado sobre el sitio construido: 300 respuestas y después 429. Las páginas inexistentes se contaban dos veces: corregido.
- **Safari:** once páginas en WebKit 27.2, a 390 y 1440 px, sin errores ni desbordes. Carrusel, menú, pedido, búsqueda y filtros funcionan.
- **Repaso visual:** mediciones repetidas en 13 páginas, con saltos de 0,023 o menos. Firefox muestra las cuatro fotos de colores.
- **Panel:** ignora los permisos que no conoce. Antes, una API más nueva dejaba afuera a todos hasta actualizar el panel.
- **Pruebas de navegador:** todo sale de una sola dirección y superaba el límite general. El sitio de prueba usa `SITE_KEY`, como en producción.
- **Revisiones independientes:** siete hallazgos en el límite y seis en las consultas, corregidos.
- **Evidencia:** lint, controles, tipos, unitarias, build, integración (178 pruebas) y 39 pruebas de navegador aprobadas. La imagen de Docker responde 503 sin la API.
- **Sin verificar:** iPhone real, lector de pantalla y qué cabecera agrega el proxy del servidor.

## 01/01/2027: revisión completa del sitio institucional (S6)

- El responsable pidió pulir el institucional antes de empezar Design y aprobó todos los puntos de la revisión previa. Cómo funciona cada cosa, en `docs/sitios/README.md`.
- **Estilos:** todos los valores en `theme.css`, lo repetido en `global.css` y una prueba que rechaza valores escritos a mano.
- **Diseño y movimiento:** páginas sin foto con el dibujo de una ventana que se abre, fotos que se mueven más lento que la página, colores en bandas, obras con grilla variada, servicios y contacto en filas, noticia destacada, paso animado de la tarjeta a la ficha y menú que se achica. Todo se desactiva si el sistema pide menos movimiento.
- **Buscadores:** título y descripción propios, dirección canónica, datos para compartir, datos estructurados, `sitemap.xml`, `robots.txt`, redirecciones del panel y preguntas por categoría. La indexación sigue apagada hasta el lanzamiento (`ALLOW_INDEXING`).
- **Rendimiento:** respuestas de la API en memoria por un minuto, páginas comprimidas, estilos dentro de la página y fotos pedidas al tamaño que ocupan, cuando haya Cloudinary.
- **Variables nuevas del sitio:** `WEB_URL` (obligatoria), `ALLOW_INDEXING` y `API_CACHE_SECONDS`.
- **Mediciones** sobre el sitio construido, en celular con red y procesador limitados: saltos del inicio de 0,465 a menos de 0,02 y del catálogo de 0,447 a 0,001; contenido principal del inicio de 2,8 s a menos de 0,8 s. Las 205 páginas del mapa responden 200, con un título principal, título único y descripción. Volviendo con el teclado, el menú ya no tapa el foco en las siete páginas probadas.
- **Revisiones independientes:** once hallazgos en diseño y base, y diez en buscadores. Corregidos los del código, salvo el envío por partes de la página comprimida, de efecto mínimo. Quedan documentados el límite de la API compartido por todas las visitas, el aviso esperable de Search Console en los productos y las direcciones de sucursales con datos repetidos.
- **Evidencia:** lint, controles, tipos, unitarias, build, integración (169 pruebas) y 38 pruebas de navegador aprobadas. La imagen de Docker responde 503 sin la API, también en una dirección que no existe. Firefox 161 revisado con capturas del inicio, el catálogo y los colores.
- **Sin verificar:** Safari, teléfonos reales y lector de pantalla.
- **Depende de otros:** el peso de las fotos (9 MB en el inicio y 15 MB en el catálogo, en escritorio) se resuelve con Cloudinary. Los borradores de textos para Aluplast están en `docs/36-textos-para-validar.md`.

## 01/01/2027: las demás páginas del sitio institucional (S4)

- Hecho: proyectos, noticias, servicios, sucursales, colores, nosotros y contacto, con sus fichas. Todos los enlaces del menú y del pie llevan a una página. Cómo funcionan, en `docs/sitios/README.md`.
- No había boceto de estas pantallas: siguen el estilo de las aprobadas y falta la revisión del responsable.
- Contacto no tenía formulario (se agregó después, ver arriba): lleva a WhatsApp, al teléfono y a «Mi pedido». Un formulario propio necesita una ruta nueva en la API.
- Con los datos locales, Nosotros muestra solo empresas y sucursales: el texto de la empresa no está cargado.
- Si falta una parte de los datos, la página muestra lo que tiene y responde 503.
- Revisión independiente: seis hallazgos, todos corregidos.
- Evidencia: lint, controles, tipos, unitarias, build, integración (169 pruebas) y 37 pruebas de navegador aprobadas. La imagen de Docker responde 503 sin la API y 200 con ella. Sin desbordes horizontales a 320, 390 y 768 px.
- Sin verificar: lector de pantalla, Firefox, Safari y teléfonos reales, y rendimiento.

## 01/01/2027: «Mi pedido» (S3)

- Hecho: agregar desde la ficha con modelo, medidas y cantidad; cantidad en el menú; `/pedido/` con productos, datos y comprobante. WhatsApp queda como segunda opción.
- En el navegador se guardan solo los productos, nunca los datos de la persona.
- Un reintento no duplica el pedido, tampoco al recargar o desde otra pestaña.
- Diferencia con el boceto: sin la casilla de mosquitero, que no tiene un dato detrás. El comprobante muestra el número de pedido.
- El correo de aviso sigue pendiente hasta conectar Brevo: los pedidos se ven en el panel.
- Revisión independiente: nueve hallazgos, ninguno grave, todos corregidos.
- Evidencia: la misma de S4.

## 01/01/2027: catálogo y ficha de producto del sitio institucional (S2)

- Hecho: `/catalogo/` y sus categorías con búsqueda, filtros y páginas; ficha de producto con fotos, línea, color y tela, combinaciones, ficha técnica, modelos, medidas, ventajas y otros productos. Cómo funciona, en `docs/sitios/README.md`.
- Aprobadas por el responsable dos dependencias: `@fontsource-variable/archivo` 6.0.2, la tipografía del boceto, y `marked` 17.0.6, para los textos con formato.
- Mientras no exista «Mi pedido», la ficha lleva a WhatsApp con el producto y lo elegido ya escritos.
- Diferencias con el boceto: los filtros son los que tienen datos, línea y tipo de puerta; el de apertura necesita que se cargue ese atributo en el panel. Casi ningún producto tiene línea y color para elegir, porque el sitio anterior no lo decía.
- Datos por revisar con el cliente: alguna descripción con un solo signo (sillón NET negro y gris) y líneas cargadas como ventajas.
- Revisión independiente: doce hallazgos, ninguno grave, todos corregidos.
- Evidencia: lint, controles, tipos, unitarias, build, integración (169 pruebas) y 32 pruebas de navegador aprobadas. La imagen de Docker responde 503 sin la API y 200 con ella. Sin desbordes horizontales entre 320 y 2400 px.
- Sin verificar: lector de pantalla, Firefox, Safari y teléfonos reales, videos de funcionamiento con datos reales, y rendimiento.

## 01/01/2027: inicio del sitio institucional (S1)

- El responsable pidió construir el sitio público a partir de la cuarta versión de los bocetos. Plan y decisiones abiertas en `docs/35-plan-sitios.md`; funcionamiento en `docs/sitios/README.md`.
- Hecho: estilos con variables, menú, pie, página no encontrada, `/health/` y el Inicio completo con los datos de la API. Las direcciones llevan barra final.
- Una sección sin contenido no se muestra. Con los datos locales no aparecen Reseñas, Video de la fábrica ni Trayectoria, porque no están cargados.
- Diferencias con el boceto: la portada usa una sola imagen o un video, que es lo que admite el panel; la tipografía es la del sistema hasta aprobar la dependencia; las noticias de redes no tienen foto; los teléfonos son los del sitio anterior, hasta que el cliente confirme los nuevos.
- Los enlaces del menú llevan a páginas que todavía no existen y muestran «No encontramos esta página».
- El sitio pide no ser indexado hasta el lanzamiento.
- Revisión independiente: diez hallazgos, todos atendidos. El de las miniaturas, que descargan la foto entera, espera a Cloudinary.
- Evidencia: lint, controles, tipos, unitarias, build, integración (169 pruebas) y 30 pruebas de navegador aprobadas. La imagen de Docker responde 503 en el inicio si la API no está, y falla su control si faltan variables. Sin desbordes horizontales entre 320 y 2400 px.
- Sin verificar: lector de pantalla y teléfono reales, video propio en la portada y en la fábrica, y rendimiento.

## 31/12/2026: primera ronda de correcciones del panel

- **Aspecto:** menú lateral azul, tarjetas claras, íconos en las acciones, foto junto al nombre en los listados, estado y acciones arriba de cada ficha, y un Inicio con cifras y accesos rápidos. Sigue con el sistema de variables y componentes de `docs/panel/estilos.md`.
- **Contraseñas:** se pueden mostrar mientras se escriben, en el ingreso, el alta y Mi cuenta.
- **Reglas de contraseña:** de 8 a 128 caracteres, con minúscula, mayúscula, número y carácter especial. Antes eran 12 caracteres sin otra regla. Las controlan la API y el panel, que muestra las reglas y una barra de nivel al elegirla. El nivel es orientativo y no impide guardar: cuenta el largo, y algo fácil de adivinar no pasa de «Aceptable». La carga de prueba rechaza fuera de esta máquina la contraseña pública de los usuarios de prueba.
- **Sitios:** líneas y colores indican si se usan en Aluplast Aberturas, en Aluplast Design o en los dos. Los listados se filtran por sitio con botones siempre a la vista. Migración `0001_catalog_sites`: lo existente queda en los dos.
- **Buscadores:** un título o resumen vacío muestra el texto que se va a usar y cómo queda. Los sitios públicos tienen que usar la misma función, `defaultSeo`.
- **Fotos:** la descripción es obligatoria, una por foto. Lo exige también la API.
- **Ordenar arrastrando:** la fila solo se mueve hacia arriba y abajo, dentro de su lista.
- **Redes y reseñas:** se muestran, se publican o se archivan, pero no se editan ni se crean en el panel. La API rechaza la edición.
- **Menú de cada fila:** editar, publicar, archivar, destacar en la portada, duplicar, ver el historial y eliminar. Un producto se publica o archiva por sitio y no se duplica.
- **Datos locales:** 632 fotos de la carga de prueba recibieron como descripción el nombre de lo que muestran. Conviene mejorarlas con el cliente.
- **Revisión independiente:** nueve hallazgos. Ocho corregidos, entre ellos colores de Design asignados solo a Aberturas, descripciones que se perdían al cerrar la ventana de subida y nombres recortados al duplicar. El noveno queda como está: repetir la carga no cambia los sitios de lo ya cargado; en la base local se corrigieron aparte.
- **Límite conocido:** si se suelta una fila con el puntero fuera de la lista mientras la página se desplaza sola, puede quedar un lugar antes del que se veía.
- Evidencia: lint, controles, tipos, unitarias, build, integración (169 pruebas) y 27 pruebas de navegador aprobadas.

## 31/12/2026: carga de prueba con los datos del sitio anterior

- **Comando nuevo:** `pnpm legacy:load` carga por la API los datos de `data/legacy` y un usuario de prueba de cada rol, en local o en staging. Rechaza cualquier otra dirección. Uso y límites en `scripts/legacy-catalog/README.md`.
- **Qué carga:** 116 productos (dos en borrador, como estaban), 25 categorías, 22 líneas, 20 colores y telas, 62 obras, 12 novedades, 5 servicios, 7 sucursales, 36 empresas y los textos fijos. Sin precios, redirecciones ni combinaciones deducidas.
- **No reemplaza G1:** los datos siguen sin validar por el cliente y no van a producción.
- **Error encontrado con la corrida real:** la API rechazaba el ingreso desde Node, porque exige el origen. Corregido en el comando, con prueba.
- **Revisión independiente:** ocho hallazgos corregidos, casi todos sobre retomar una carga interrumpida: productos trabados o duplicados, fotos que no se reintentaban, contenido de la papelera que volvía y un bloqueo del sitio anterior que no detenía la carga.
- **Prueba de navegador inestable:** la de obras y redirecciones a veces seguía antes de terminar de guardar. Corregida.
- **Descarga real de las fotos:** hecha en local el 31/12/2026, 681 archivos sin fallas.
- **Sin probar:** una API de staging, que todavía no existe.
- Evidencia: lint, controles, tipos, unitarias, build, integración (165 pruebas) y 27 pruebas de navegador aprobadas.

## 31/12/2026: refuerzos de seguridad y colores en uso

- **Panel:** política de contenido (CSP) y tiempo máximo de cada pedido, exportación y subida. Si el servidor tarda demasiado, el panel lo explica.
- **API:** cada hora borra las sesiones y los enlaces de contraseña vencidos.
- **Dependencias:** los diez avisos de `pnpm audit` quedaron en cero, con tres versiones corregidas fijadas en `pnpm-workspace.yaml`.
- **Colores en uso:** ya no se puede dejar de ofrecer un color que usa una variante. El panel dice cuáles son. Cierra el punto «A definir» de P4.
- **Revisión independiente:** ningún hallazgo grave y tres menores, corregidos con pruebas: un color de la papelera que se desmarcaba no se podía volver a marcar; reintentar una lista que ya se había guardado culpaba a otra persona; y el control de la política no miraba todas las ventanas de las pruebas.
- **Queda como está:** una variante puede quedar con un color que no se ofrece si se la pasa a otra línea, o si alguien quita ese color mientras otra persona la edita.
- Evidencia: lint, controles, tipos, unitarias, build, integración (163 pruebas) y 27 pruebas de navegador aprobadas.

## 31/12/2026: pruebas de errores y documentación al día

- **API:** pruebas de lo que se rechaza porque rompería otros datos (borrar algo en uso, archivar un borrador, categorías del otro sitio, exportar de más), de los enlaces firmados, de la duración de la sesión, de los límites de intentos y de los reintentos de correos. También de la biblioteca de archivos.
- **Panel:** pruebas de navegador de lo que se ve cuando algo falla: sin conexión, dirección inexistente, dato rechazado al guardar, sesión terminada con cambios sin guardar, subida cortada y borrado de algo en uso.
- Ninguna encontró un error en el código: solo se agregaron pruebas.
- **Documentación:** guías nuevas de pruebas, seguridad y primer despliegue, y una sola lista de pendientes. `docs/31` contradecía los permisos aprobados y ahora coincide con ellos. Los documentos iniciales reemplazados lo dicen al comienzo.
- **Revisión independiente:** un hallazgo medio y seis menores, corregidos. El medio: una prueba salía de la página antes de que terminara el borrado.
- Evidencia: lint, controles, tipos, unitarias, build, integración (161 pruebas) y 26 pruebas de navegador aprobadas.

## 31/12/2026: límites y compresión de la API, y peso del panel

- **Límites:** uno general por dirección y otro para las exportaciones por usuario, además de los que ya tenían el ingreso y los pedidos. Lista completa en `docs/backend/api.md`.
- **Compresión:** las respuestas de la API viajan con gzip. Los archivos del panel ya se servían comprimidos.
- **Peso del panel:** la primera descarga bajó de 445 a 197 KB comprimidos. Seis rutas importaban sus filtros u otros datos desde el archivo de una pantalla, y así arrastraban el editor de textos y otros componentes. Una prueba evita que vuelva a pasar.
- **Medición de la API** en esta máquina, sin red, con 3000 productos y 60.000 registros de auditoría: listados y búsqueda entre 8 y 35 ms de mediana, última página de auditoría 76 ms, 200 pedidos simultáneos del listado público en 0,8 s. No mide un servidor real ni un producto con muchas variantes.
- **Revisión independiente:** un hallazgo serio y tres menores, corregidos. El serio: sin `CLIENT_IP_HEADER`, detrás de un proxy, una sola visita podía agotar el límite de todas. Ahora, en producción y sin esa variable, el límite general no se aplica: hay que definirla al desplegar.
- Evidencia: lint, controles, tipos, unitarias, build, integración con PostgreSQL y veinte pruebas de navegador aprobadas.

## 31/12/2026: panel P6, auditoría, correos y revisión final

- Con esta etapa quedan hechas las seis del plan del panel.
- Listado de auditoría con filtros, valores anteriores y nuevos, e historial de cada elemento. Listado de correos con reintento de los fallidos y acceso desde Inicio. Las dos secciones son solo del administrador. Funcionamiento en `docs/panel/README.md`.
- **Cambios en la API:** la auditoría trae el nombre y el sitio de cada elemento, y un borrado definitivo guarda el nombre. Sin migración. Lo borrado antes de este cambio figura como «ya no existe».
- **Tres roles:** `roles.test.ts` comprueba el menú, lo permitido y las páginas cerradas de administración, contenidos y comercial.
- **Accesibilidad y celular:** `quality.test.ts` abre 35 páginas a 320 px y controla nombres de los controles, títulos, contraste, tamaño y desborde; además, un recorrido con teclado. Sin dependencias nuevas.
- **Revisión independiente:** ningún hallazgo grave, tres medios y seis menores. Corregidos: campo y estado sin traducir, coordenadas redondeadas que ocultaban un cambio, prueba de accesibilidad que aceptaba una página de error, sitio que faltaba en categorías y en lo borrado, y enlace a una redirección que abría la lista equivocada. El enlace de una reseña ya no se guarda en la auditoría, porque puede llevar a su autor.
- **Queda como está:** el filtro por persona ofrece hasta 100 usuarios. El nombre original de un archivo borrado queda en la auditoría.
- Evidencia: lint, controles, tipos, unitarias, build, integración con PostgreSQL (141) y veinte pruebas de navegador aprobadas. Capturas de las secciones nuevas revisadas en escritorio y celular, antes de las correcciones de la revisión.
- Sin verificar: lector de pantalla real, teléfono real y envío real de correos, que espera a Brevo.

## 31/12/2026: panel P5, contenido, textos fijos y redirecciones

- Obras, novedades, servicios, sucursales, empresas, preguntas y reseñas, con galería en las dos primeras. Textos fijos de cada sitio, redirecciones y contenido sin publicar en Inicio. El menú se agrupa por tema. Funcionamiento en `docs/panel/README.md`.
- Sin cambios en la API ni dependencias nuevas.
- **Revisión independiente:** un hallazgo alto y ocho menores, todos corregidos menos uno en parte. El alto: PostgreSQL devuelve las claves de un objeto en otro orden y el panel las tomaba por cambios, así que guardar un título podía pisar un botón que otra persona acababa de cambiar. También afectaba los beneficios y las medidas de un producto. Corregido con prueba de regresión.
- **Los menores:** fecha a medio escribir guardada como vacía, barra final que faltaba al guardar con Enter, empresas sin nombre imposibles de distinguir al ordenar, sucursal dada por eliminada mientras cargaba, dominio ajeno recortado en una redirección y avisos que faltaban. El origen de una reseña ahora se elige siempre; el tipo de sucursal y la red social conservan un valor inicial a la vista.
- **Queda como está:** dos personas que guarden el mismo texto fijo en el mismo instante pueden pisarse.
- La vista previa espera las pantallas públicas.
- Evidencia: lint, controles, tipos, unitarias, build, integración con PostgreSQL y catorce pruebas de navegador aprobadas. Capturas revisadas en escritorio y celular, antes de las correcciones de la revisión.
- Sin verificar: lector de pantalla real y teléfono real.

## 31/12/2026: panel P4, editor de productos

- Listado con filtros y papelera, y editor por pestañas: general, sitios, líneas y colores, modelos, variantes y precios, archivos, filtros y relacionados. Funcionamiento en `docs/panel/README.md`.
- **Cambios en la API:** líneas, modelos y variantes nuevos quedan al final y se pueden ordenar. Un relacionado en la papelera puede quedar, pero no agregarse. Un video de YouTube se guarda una sola vez y se puede volver a usar.
- **Encontrado por el recorrido:** los errores dentro de beneficios, grupos y medidas no se mostraban. Corregido con prueba de regresión.
- **Revisión independiente:** un hallazgo alto, tres medios y cinco bajos. Corregidos: video de YouTube que no se podía agregar dos veces, `0.125` leído como 125, ventana de edición que pasaba a crear si otra persona borraba lo editado, texto falso sobre los colores de las variantes, cierre de ventanas sin preguntar, aviso confuso al agregar a un sitio y compatibilidad de navegadores.
- **Queda como está:** dos personas que reemplacen la misma lista en el mismo instante pueden pisarse. Si no es al mismo tiempo, el panel avisa.
- **A definir:** hoy se puede dejar de ofrecer un color que una variante usa. El panel avisa y la variante lo conserva; la ficha pública no trae el nombre de ese color.
- Evidencia: lint, controles, tipos, unitarias, build, integración con PostgreSQL y diez pruebas de navegador aprobadas. Capturas revisadas en escritorio y celular.
- Sin verificar: lector de pantalla real y teléfono real.

## 31/12/2026: panel P3, base del catálogo y archivos

- Categorías en dos niveles, líneas, colores y telas, atributos con sus opciones, y filtros de cada categoría. Alta, edición, publicación, papelera, orden y subida de imágenes.
- Base común de listado, ficha y acciones en `features/content`, que después usan las secciones de contenido. Cómo agregar una: `docs/panel/README.md`.
- **Cambios en la API:** lo nuevo queda al final de su lista, el listado de categorías sale agrupado y hay dos rutas para ordenar atributos y opciones.
- **Dependencias:** las aprobadas en el plan. Se declaró también `@dnd-kit/dom` 0.5.4, el núcleo de `@dnd-kit/react` que su documentación pide importar.
- **Editor visual:** se comprobó con 22 textos qué conserva. Negrita, cursiva, subtítulos, listas, citas y enlaces vuelven idénticos.
- **Encontrado por el recorrido:** lo escrito justo después de tocar «Negrita» se perdía. Corregido.
- **Revisión independiente:** un hallazgo alto, corregido con prueba de regresión: una ficha abierta con datos en memoria no mostraba lo que otra persona acababa de guardar y podía pisarlo. También se corrigieron tres medios (unidad en atributos que no son números, movimientos rápidos que se perdían y categoría publicada dentro de una oculta) y los bajos con efecto.
- La subida de archivos funciona solo fuera de producción hasta conectar Cloudinary.
- Sin verificar: lector de pantalla real y teléfono real.

## 31/12/2026: panel P2, pedidos e inicio

- Listado con filtros, ficha con productos e historial, tomar, reasignar, notas, cerrar, reabrir y exportar en CSV y PDF. Inicio con lo pendiente de cada rol.
- La API agrega al historial el nombre de quien recibió el pedido.
- **PDF:** PDFKit 0.21.0, aprobado por el responsable. El límite es de 1000 pedidos. Medido en esta máquina: 1000 cortos, 0,5 s con pausas de hasta 44 ms; 200 con 50 productos de nombres larguísimos, 3 s y hasta 119 ms.
- **Revisión independiente:** sin problemas altos. Se corrigieron cuatro medios: filtro de vendedor sin acceso, asignación que pisaba un cambio no visto, nota que se podía perder y foco al tomar un pedido. Una segunda revisión, sobre el PDF y esos arreglos, encontró otros dos medios, también corregidos: el PDF frenaba la API con pedidos largos y una ventana quedaba trabada después de un cambio ajeno.
- **Encontrado por los recorridos:** el paquete de producción no arrancaba porque una dependencia de PDFKit leía un archivo que no viaja en él (resuelto en `apps/api/vite.config.ts`), y las fechas del filtro no se podían escribir con el teclado (resuelto con `DateFilter`).
- Los borradores de contenido del inicio pasan a P5, cuando existan sus pantallas.
- **Observado:** una compilación del panel falló una vez con un error interno de rolldown y no se repitió en tres intentos seguidos. Causa sin determinar.

## 31/12/2026: sistema de estilos del panel

- Pedido del responsable antes de seguir: que el aspecto se pueda pulir sin tocar cada pantalla.
- Variables por función en `theme.css`, componentes compartidos y páginas sin estilos propios. Una prueba falla si se escribe un estilo suelto. Cómo cambiar cada cosa: `docs/panel/estilos.md`.
- Sin cambios de aspecto buscados. Las seis pruebas e2e siguen aprobadas.

## 31/12/2026: acceso y usuarios del panel (P1)

- Plan del panel aprobado en `docs/34-plan-panel.md`, con la exportación en PDF dentro de P2.
- Ingreso, recuperación, contraseña por enlace, cambio de contraseña, menú por permisos y administración de usuarios. Funcionamiento en `docs/panel/README.md`.
- Ruta nueva en la API para que un administrador genere el enlace de quien olvidó su contraseña.
- Las pruebas e2e usan una base temporal y se sumaron al CI.
- Revisión independiente: ningún hallazgo alto y siete medios, todos corregidos, igual que los bajos con efecto. Los principales: foco al cerrar ventanas, páginas fuera de rango, un enlace nuevo en la misma pestaña y cambios de rol o de usuario con el panel abierto.
- Evidencia: lint, controles, tipos, pruebas, build e integración aprobados. Seis pruebas e2e, una con el recorrido completo de acceso. La imagen Docker del panel arranca y responde.
- Sin verificar: lector de pantalla real y teléfono real.
- A confirmar: un administrador puede generar el enlace de contraseña de otro administrador. Queda en la auditoría, pero el otro no recibe aviso.
- Dependencias de apoyo que no estaban en el plan: `jsdom` y `@testing-library/dom`, solo para pruebas. `zod`, ya usada en el resto, pasa a ser dependencia directa del panel.

## 31/12/2026: pedidos y recorrido completo (B6 y B7)

- Recepción de pedidos con precio del servidor, copia inmutable y protección contra doble envío. Seguimiento, exportación en CSV, correos pendientes y consulta de auditoría. Funcionamiento en `docs/backend/pedidos.md`.
- Recorrido completo probado desde una base vacía: primer administrador, invitaciones, producto con foto y precio, publicación, pedido y cierre. Usa la aplicación HTTP con PostgreSQL, sin navegador porque las pantallas no existen.
- Las cuatro pruebas e2e de arranque pasan con las compilaciones de producción.
- Revisión independiente: ningún hallazgo alto, dos medios y siete bajos. Corregido lo que afecta hoy; lo que depende de conectar el correo quedó anotado en `pedidos.md`.
- Criterio adoptado, a confirmar con el cliente: si el color elegido define otra variante, el ítem queda sin precio y para consultar.
- La exportación máxima, 5000 pedidos con 50 productos cada uno, se probó una vez y termina bien. No se midió su consumo.
- Evidencia: 109 pruebas de integración y 17 unitarias de la API. Lint, tipos, build y controles aprobados.
- Sin verificar: comando del primer administrador en una terminal real.
- Falta para usarlo en producción: conectar Cloudinary y Brevo, ejecutar migraciones y crear el administrador desde la imagen, definir `CLIENT_IP_HEADER` y limpiar enlaces vencidos.

## 31/12/2026: contenido y redirecciones en la API (B5)

- Rutas del panel y públicas de obras, novedades, servicios, sucursales, empresas, preguntas, reseñas y bloques fijos, con galerías. Redirecciones manuales, mapa del sitio y vista previa de todo lo que tiene página. Funcionamiento en `docs/backend/api.md`.
- Evidencia: pruebas de integración con PostgreSQL de cada sección, incluidas las redirecciones simultáneas.
- Revisión independiente: dos hallazgos altos, uno medio y siete bajos. Corregidos, salvo el que sigue. El principal: una dirección con y sin barra final se trataba como dos, y así una redirección podía tapar una página o formar un bucle.
- Queda como está: renombrar una página archivada elimina la redirección manual que salía de su nueva dirección, porque la dirección pasa a ser de la página.

## 31/12/2026: catálogo y archivos en la API (B4)

- Rutas del panel y públicas de categorías, líneas, terminaciones, atributos, productos y archivos, con papelera, redirecciones, filtros, vista previa y auditoría. Funcionamiento en `docs/backend/api.md`.
- Evidencia: 60 pruebas de integración de la API con PostgreSQL y 17 unitarias. Lint, tipos, build y controles aprobados.
- Revisión independiente: tres hallazgos altos y cuatro medios, todos corregidos. Los principales: fotos de una línea oculta que seguían como portada, dirección de subida que podía reemplazar un archivo ya confirmado y bloqueo cruzado al relacionar dos productos a la vez.
- Al restaurar, lo que fue público vuelve archivado y no como borrador: así un cambio de URL posterior deja su 301.
- Los archivos se guardan en una carpeta local. En producción la subida responde 503 hasta conectar Cloudinary.

## 31/12/2026: acceso, usuarios y permisos (B3)

- Better Auth 1.7.32 dentro de la API, administración de usuarios, invitaciones, permisos por ruta, formato común de errores y comando `pnpm admin:create`. Funcionamiento en `docs/backend/acceso-y-permisos.md`.
- Evidencia: 17 pruebas unitarias y 30 de integración con PostgreSQL. La imagen compilada responde en modo producción y no muestra el documento OpenAPI.
- Revisión independiente: ocho hallazgos graves o medios, todos corregidos y con prueba, salvo la carrera entre ingreso y desactivación, cubierta al cerrar las sesiones también al activar. Los principales: enlaces viejos que seguían sirviendo, datos personales que la librería imprimía al fallar la base y límite de intentos evitable detrás de un proxy.
- El comando del primer administrador no se ejecutó en una terminal real: se probó la función que usa.
- Falta: pantalla para elegir contraseña, envío real de correos y limpieza de tokens vencidos.

## 31/12/2026: base de datos (B2)

- 39 tablas en `packages/db`, primera migración, comandos `db:generate`, `db:migrate` y `db:seed`, y bases temporales para pruebas. Funcionamiento en `docs/backend/base-de-datos.md`.
- Evidencia: 33 pruebas unitarias, incluida la comparación de 31 tablas con su schema, y las de integración contra PostgreSQL 17.
- Revisión independiente: nueve hallazgos. Se corrigieron los de la base; los que dependen de la API quedaron listados en su documentación.
- Sin datos del sitio anterior ni del cliente: los datos ficticios lo indican en su nombre.

## 31/12/2026: schemas compartidos (B1)

- `packages/schemas`: enums, schemas de fila, alta, cambio, reemplazo, consulta y respuesta de todas las entidades del plan, tipos inferidos y permisos por rol. Funcionamiento en `docs/backend/schemas.md`.
- 180 pruebas: reglas comunes a todos los schemas y casos propios de cada entidad.
- Revisión independiente contra el plan y los datos del sitio anterior: diez hallazgos, todos corregidos. Los principales: filtros por atributo que se descartaban, categorías destacadas y vista previa sin contrato, textos de redes de más de 600 caracteres y saltos de línea en nombres.
- La vista previa se agregó al plan: enlace firmado de corta duración.

## 31/12/2026: plan del backend (B0), aprobado

- PR 3 y PR 4 mergeados en `main` con autorización y CI aprobado. El repositorio sigue público.
- Cinco decisiones del responsable registradas en `docs/31`. Plan de tablas, permisos, rutas y etapas en `docs/33-plan-backend.md`. Aprobado por el responsable, con autorización para subir y mergear cada etapa si el CI está en verde y la revisión no deja problemas graves.
- Librerías probadas en una carpeta temporal con Hono 5.0.7: `@hono/zod-openapi` 1.7.3 valida, rechaza datos incorrectos y genera el documento; `better-auth` 1.7.32 bloquea el registro, permite el ingreso y devuelve el rol. La prueba de acceso usó datos en memoria, no PostgreSQL.
- Datos del catálogo anterior: su revisión se posterga por decisión del responsable.

## 30/12/2026: pedido del cliente y cuarta versión visual (F04-01), pendiente de aprobación

- Pedido contrastado con lo aprobado, los datos del sitio anterior y la propuesta visual: `docs/32-pedido-cliente-2026-12-30.md`.
- Decidido por el responsable del proyecto: pedido que funciona como carrito y no cobra, reglas de URL, revisión previa en Search Console y presencia reducida del azul marino. Registrado en `docs/31`; documentos relacionados y `AGENTS.md` actualizados. Se retiran las tareas F10-01 y F10-02 y se agrega F12-02.
- Cuarta versión en el mismo lienzo privado: https://claude.ai/artifact/RL7qjB6WwbzFy4LNTq1ej5. Dieciocho pantallas; se suma «Mi pedido» institucional. Reemplaza las versiones anteriores.
- Institucional: negro `#121315`, blanco y grises, rojo `#D4330F` en botones, azul `#0B4A7C` en selecciones y marino `#071F33` en pie y datos de trayectoria. Inicio con el orden pedido por el cliente.
- Categorías del inicio: carrusel basado en el de destinos de Hospeda, con tarjeta central, vecinas desenfocadas, contador y vuelta continua. El mapa se reemplaza por la lista de las nueve categorías, sincronizada con las tarjetas. Probado con flechas, teclado, lista, clic en la vecina y deslizamiento táctil.
- Design: tonos cálidos y verde. El verde del logo es provisorio: falta el original.
- Sin material todavía, marcado entre corchetes: reseñas, videos de funcionamiento, fotos por línea, precios, pérgolas, barras, reposeras y tres teléfonos dudosos.
- Verificado con un visor local: sin desbordes horizontales (320, 390, 768, 1100, 1440, 1920 y 2400 px en el inicio; 1440 en escritorio y 320, 390 y 768 en las versiones de celular), filtros, cotización, pedido completo, carruseles, pausa y movimiento reducido. No se hizo una auditoría de accesibilidad ni se midió el rendimiento.
- Origen de las URLs duplicadas identificado con `data/legacy`. No se modificó el sitio publicado. Bloqueo: falta acceso a Search Console.

## 30/12/2026: propuesta visual, tercera versión (F04-01), pendiente de aprobación

- La segunda versión fue rechazada. Cambios pedidos, en el mismo lienzo privado: https://claude.ai/artifact/RL7qjB6WwbzFy4LNTq1ej5. Reemplaza la dirección visual de las entradas siguientes.
- Azules más oscuros (`#0B4A7C` y `#071F33`), divisores curvos suaves de un solo trazo, portada al 100 % del alto de la ventana con fotos a todo el ancho, fondos fotográficos en varias secciones, parallax y microanimaciones.
- El inicio institucional conserva exactamente las secciones del sitio anterior y su orden: portada, buscador, categorías destacadas, Aluplast Design, proyectos destacados, novedades, "se nota", asociados y pie. El mismo criterio se aplicó al inicio de Design; "Mesa ratona", repetida en el catálogo anterior, figura una sola vez. Se omitieron las etiquetas "OFERTA" sin precio.
- Las portadas usan fotos en movimiento, no video: los videos de Aluplast solo se encontraron en YouTube. Faltan los archivos originales y fotos de mayor resolución (las actuales miden entre 620 y 1420 px de ancho).
- Las animaciones se pueden pausar en la portada y se desactivan si el sistema pide movimiento reducido.
- Verificado con un visor local: sin desbordes horizontales, filtros, selectores, compra, buscador, carruseles, pausa y movimiento reducido. En el lienzo se comprobó el inicio institucional en escritorio. No se hizo una auditoría de accesibilidad ni se midió el rendimiento.

## 30/12/2026: propuesta visual, segunda versión (F04-01), pendiente de aprobación

- Cambios pedidos tras revisar la primera versión, en el mismo lienzo privado: https://claude.ai/artifact/RL7qjB6WwbzFy4LNTq1ej5. Reemplaza la dirección visual descripta en la entrada siguiente.
- Dieciséis pantallas, ocho en escritorio y ocho en celular. Institucional: inicio, catálogo y ficha. Design: inicio, colección, configurador, materiales y compra (carrito, datos, pago y confirmación).
- Marca: logo del sitio anterior, azul y rojo en superficies grandes, y arcos azul y rojo como divisores entre secciones. Formas redondeadas en botones, imágenes y tarjetas.
- El logo en color se reconstruyó con la versión blanca de 550 × 128 px y los colores de la versión de 111 × 38 px. Falta el original vectorial.
- Ficha de producto: selector de línea y selector con las 16 terminaciones publicadas, que cambia el detalle del perfil y la casa de ejemplo. Qué colores admite cada línea no está publicado y figura a confirmar.
- La compra es solo una propuesta visual: el checkout sigue sujeto a aprobación. Costos de envío, datos bancarios, precios y showrooms de retiro figuran a confirmar.
- Verificado con un visor local: sin desbordes horizontales en 1440 px y, en las versiones de celular, en 320, 390 y 768 px. Se probaron filtros, selectores y el recorrido de compra por transferencia. No se hizo una auditoría de accesibilidad.

## 30/12/2026: propuesta visual (F04-01), pendiente de aprobación

- Doce pantallas navegables: inicio, listado y ficha de los dos sitios, en escritorio y celular. Lienzo privado: https://claude.ai/artifact/RL7qjB6WwbzFy4LNTq1ej5
- Dirección institucional: blanco, azul `#0071BA` y rojo `#ED4122` tomados del logo actual, con su corte diagonal en la portada. Dirección Design: gris aluminio y grafito, sin color de acento. Una sola familia tipográfica, Archivo, en dos anchos.
- Se aparta de los tokens candidatos de `docs/24` (colores y tipografías). Es una propuesta: nada de esto está aprobado ni pasó al código.
- Textos, productos, obras y direcciones salen de `data/legacy`. Precio, disponibilidad, dirección de Villa Elisa y logos de asociados figuran como pendientes. El logo es provisorio.
- El configurador ofrece las seis combinaciones NET publicadas. Las otras tres derivan a consulta y no muestran la imagen de otra combinación.
- Verificado con un visor local: sin desbordes horizontales en 320, 390, 768 y 1440 px; filtros y configurador probados en los casos principales. No se hizo una auditoría de accesibilidad.
- Las fotos de obras disponibles miden 1100 × 600 px. Hacen falta los originales para portadas a pantalla completa.
- Los renders del sillón simple gris y negro microtexturado con tela Grey casi no se distinguen. A confirmar con el cliente.
- Referencias: se revisó la portada de Alucraft. No se encontró el sitio de Leffler-Dietz, falta su dirección.
- CI del PR 3: primera corrida real en GitHub, aprobada. El repositorio sigue público.

## 30/12/2026: controles del repositorio (F00-04)

- Tomado de Hospeda y reescrito sin dependencias nuevas: hooks de Git (lint, credenciales y formato del mensaje), guard de `z.coerce.boolean()`, rechazo de pruebas desactivadas, `.nvmrc` y plantilla de PR. Lo descartado y lo diferido está en `docs/bootstrap.md`.
- Evidencia: lint, guards, typecheck, test y build con resultado 0. 35 pruebas en `scripts/guards`. Con los hooks activos se rechazaron cuatro commits incorrectos: mensaje, atribución, credencial y prueba desactivada.
- Revisión independiente sin bloqueantes. Se corrigieron la activación de los hooks en copias ya instaladas y seis casos de detección.
- PR 1 y PR 2 mergeados en `main` con autorización, sin CI de GitHub: ninguna corrida se creó. Los mismos pasos pasaron en clones limpios.
- Pendiente de un administrador de la organización: repositorio privado y GitHub Actions habilitado.
- Pendiente del cliente: las preguntas sobre catálogo, precios, sucursales y material ya están redactadas.

## 30/12/2026: fase inicial (F00-01, F00-02, F00-04, F01-01, F01-02)

Commits locales autorizados el 30/12/2026, sin push ni despliegue. Documentación en `main`; `chore/monorepo-bootstrap` parte de `main` y `feat/legacy-catalog-extraction` parte de la anterior.

### Estado

| Bloque | Estado | Evidencia |
|---|---|---|
| Auditoría (G0) | Terminado | `docs/auditoria-arranque.md` |
| Extracción (F00-01, F00-02) | Terminado, pendiente de revisión humana | `data/legacy/`, `scripts/legacy-catalog/` |
| Convenciones de Hospeda (F00-04) | Terminado | `docs/bootstrap.md`, commit `f7c1f112c079` |
| Bootstrap, CI y Docker (F01-01, F01-02) | Parcial: falta ejecutar el CI en GitHub | `docs/bootstrap.md` |

### Extracción
- 233 URLs obtenidas, 219 de 219 del sitemap, 15 alias, 0 errores.
- 116 fichas: 101 institucionales y 15 de Design. Los recuentos de listado y fichas coinciden en las 25 categorías. En las 17 institucionales también coincide el número visible en la página; Design no lo muestra.
- Contraste con la caché previa de la API: sin diferencias en claves, nombre, estado, categorías, cantidad de imágenes ni cantidad de atributos. Los 62 proyectos también coinciden.
- 743 recursos registrados. No se descargaron ni se comprobó que respondan.
- Primera pasada corregida tras revisar los datos: medidas truncadas, códigos de modelo sin reconocer, rutas anidadas de Design, videos omitidos y URLs firmadas. Cada corrección del análisis de medidas, códigos y rutas tiene prueba de regresión.

### Comandos y resultados

| Comando | Resultado |
|---|---|
| `pnpm legacy:extract --resume` | 0 |
| `pnpm install --frozen-lockfile` | 0 |
| `turbo run typecheck test build --force` | 0, 24 de 24 tareas, sin caché |
| `pnpm lint` | 0 |
| `pnpm guards` y `pnpm guard:build` | 0 |
| `pnpm test:integration` | 0, 2 pruebas contra PostgreSQL local |
| `pnpm --filter @repo/e2e run test:e2e` | 0, 4 pruebas, cuatro apps |
| `docker build` de las cuatro imágenes | 0 |
| Ejecución de las cuatro imágenes | 200, usuario `node`. `/ready` da 503 sin base y 200 con base |

Pruebas unitarias: 73 (43 de extracción y 30 del resto).

### Variables de entorno locales
- Un `.env.example` por app y carga de `.env` en desarrollo desde `packages/config`, con 4 pruebas.
- Comprobado con `pnpm dev`: las cuatro apps responden 200 en los puertos definidos por archivo y, sin archivo, en los predeterminados.
- Repetidos después del cambio: lint, guards, typecheck, test, build, integración, e2e y las imágenes de web y admin, todos con resultado 0.

### Revisión independiente del código
- Sin hallazgos bloqueantes. Se corrigieron seis: rechazo de acceso ignorado en los listados, sitemap inválido sin aviso, decimales con coma leídos como dos valores, corridas parciales que pisaban `data/legacy`, redirecciones sin destino y `guard:build` que podía omitir una app.
- Cinco tienen prueba de regresión. El desvío de las corridas parciales se comprobó ejecutando `--resume --limit 5`.
- Los manifests regenerados desde la caché son idénticos a los entregados.

### No ejecutado
- Workflow de GitHub Actions: requiere push.
- Configuración de Coolify: solo propuesta.
- e2e dentro del CI: decisión pendiente.

### Decisiones técnicas tomadas
- La fuente es el HTML público y los listados estáticos del propio sitio. No se consultó la API del proveedor anterior.
- pnpm 11.29.1 en lugar de 12: con pnpm 12, el cambio automático desde el pnpm 10 instalado rompía Turbo con `Exec format error`. Coincide con la línea que usa Hospeda.
- TypeScript 6.0.3: `@astrojs/check` no admite la versión 7.
- Better Auth, migraciones y paquetes sin consumidor quedaron diferidos.

### Bloqueos y pendientes
- **D01**: el repositorio remoto es público. No hacer push hasta resolverlo.
- **D02**: staging compartiría el VPS con el sitio en producción.
- **D07**: resuelta, commits y ramas locales autorizados.
- **D03 a D06**: precios, fichas duplicadas, combinaciones de Design y borradores, a definir con el cliente.

### Consumo externo
Lecturas públicas de `aluplast.com.ar` (dos conexiones, 400 ms entre inicios), registro de npm, imágenes base de Docker y el navegador de Playwright. Ninguna llamada a Cloudinary, R2, Brevo, Mercado Pago ni Sentry.

### Gates
- **G0**: listo para revisión.
- **G1**: datos entregados, falta la validación humana.
- **G2**: verificado en local; falta una ejecución real del CI.

Siguiente tarea autorizada: ninguna hasta la revisión. F00-03 (equivalencias y variantes) necesita al cliente.
