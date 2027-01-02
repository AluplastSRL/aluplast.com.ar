# Panel de administración

Código en `apps/admin`: TanStack Start, React, Tailwind y Radix. Plan y etapas en `docs/34-plan-panel.md`.

## Cómo está organizado
| Carpeta | Qué contiene |
|---|---|
| `src/routes` | Una ruta por página. `_acceso` agrupa las que no piden sesión y `_panel` las privadas |
| `src/features` | Pantallas y pedidos a la API de cada sección |
| `src/components/ui` | Botón, campos, tabla, ventanas, menú, avisos y paginación |
| `src/components/layout` | Marco del panel y menú |
| `src/lib` | Cliente de la API, errores, textos y fechas |
| `src/start.ts` | Cabeceras de seguridad de cada página |

## Cómo funciona
- **Sesión:** el navegador llama a la API con la cookie. El servidor del panel solo entrega la página y no conoce al usuario, por eso las rutas usan `ssr: false`.
- **Dirección de la API:** el servidor lee `API_URL` al recibir cada visita y la escribe en la página. La misma imagen sirve para staging y producción. Sin esa variable, en producción la página responde con error.
- **Páginas privadas:** `routes/_panel.tsx` consulta al usuario actual y, sin sesión, manda a `/ingresar/`. Después vuelve a la página pedida, solo si es del propio panel.
- **Fin de la sesión:** cualquier respuesta 401 vuelve al ingreso. Un pedido donde el 401 significa otra cosa se marca con `meta: { isPublic: true }`.
- **Permisos:** `assertPermission` corta la página y `navigation.ts` arma el menú. Es comodidad: la API comprueba siempre.
- **Validación:** los formularios usan los schemas de `@repo/schemas`. `form-messages.ts` traduce sus errores. Los mensajes de la API son para desarrollo y no se muestran: `describeError` da el texto según el código.
- **Filtros:** viven en la dirección, así se comparten y funciona el botón de volver.

## Agregar una sección
1. Crear `features/<sección>/<sección>.api.ts` con sus pedidos, usando `apiRequest` y los schemas compartidos. Si es contenido con borrador y papelera, seguir los pasos de «Catálogo y base común».
2. Crear la página en `features` y su ruta en `routes/_panel`, con `assertPermission` en `beforeLoad`.
3. Sumarla a `components/layout/navigation.ts`, con su grupo del menú.
4. Probar la lógica en `apps/admin/test` y el recorrido en `e2e/tests`.

**Peso del panel:** una ruta importa de un archivo `.tsx` de `features` solo su página. Los filtros de la dirección van aparte, en un archivo `.ts`: el enrutador los necesita al iniciar y arrastrarían la pantalla completa a la primera descarga. `bundle.test.ts` lo controla. `MarkdownControl` está separado de los demás campos para que los listados no carguen el editor de textos.

`routeTree.gen.ts` se genera al compilar o con `pnpm dev`. No editarlo.

## Criterios de interfaz
- Textos en español neutro, con trato de usted.
- El rojo es solo para acciones peligrosas. El azul marca lo principal y lo seleccionado.
- Los colores, tamaños y componentes se explican en `docs/panel/estilos.md`. Las páginas no llevan estilos propios.
- Toda acción difícil de deshacer se confirma y explica su consecuencia.
- Las tablas pasan a tarjetas en el celular.

## Pruebas
`pnpm test:e2e` crea una base temporal con un usuario de cada rol, prueba con las compilaciones de producción y la borra al terminar. No toca la base de desarrollo. Para una sola prueba, con todo compilado: `pnpm --filter @repo/e2e test:e2e panel-access`.

La API permite cinco ingresos por minuto y por dirección. Las pruebas del administrador reutilizan la sesión que guarda `session.setup.ts`, con `test.use({ storageState: ADMIN_SESSION })`. Las de los otros roles, `EDITOR_SESSION` y `SELLER_SESSION`, las crea `e2e/run.ts`.

- `roles.test.ts`: menú, páginas permitidas y páginas cerradas de cada rol.
- `quality.test.ts`: abre los listados y altas a 320 px y controla nombres de los controles, títulos, contraste, tamaño y desborde. **Una página nueva se agrega a su lista.** No reemplaza una prueba con un lector de pantalla real.

## Contenido, textos fijos y redirecciones
Código en `features/sections`, `features/sites` y `features/redirects`.
- **Siete secciones:** obras, novedades, servicios, sucursales, empresas, preguntas y reseñas usan la base común. Lo que cambia está en `features/sections/sections.ts`.
- **Nombre de cada fila:** la base identifica todo por `name`. Donde la API lo llama de otra manera, el schema de la fila lo agrega. Una empresa sin nombre se lista como «Empresa sin nombre», y ese texto nunca se guarda.
- **Novedades:** el panel solo crea y edita artículos. Lo que viene de una red se muestra con `SocialPostView`: se puede publicar, archivar y cambiar sus fotos, porque las direcciones de Facebook vencen. El texto no se edita, y la API también lo rechaza. La fecha ordena el listado, pero una fecha futura no demora la publicación.
- **Reseñas:** llegan solo de Google, así que no hay alta ni edición. Hasta conectar la cuenta, el listado lo explica.
- **Fotos y videos:** `GalleryCard` guarda la galería de obras y novedades aparte de los datos, después del primer guardado. El primer archivo es la portada.
- **Textos de los sitios:** portada, trayectoria, contacto y otras partes fijas. No tienen borrador: guardar es publicar. La API reemplaza el bloque completo, así que el panel vuelve a leerlo y envía solo lo que cambió sobre lo último guardado. Dos personas que guarden en el mismo instante todavía pueden pisarse.
- **Agregar un bloque fijo:** sumar su clave y su schema en `@repo/schemas`, y su título, valores vacíos y campos en `features/sites/blocks.tsx`. Si falta, no compila.
- **Redirecciones:** las automáticas las crea la API. Editar una la convierte en manual y borrarla es definitivo. La API rechaza la que taparía una página publicada. Antes de redirigir una dirección duplicada hay que revisar Search Console.
- **Direcciones:** `withFinalSlash` agrega la barra final a las páginas propias y `toSitePath` acepta la dirección completa pegada. Un error de la API sobre un campo se traduce con `translateMessage`.
- **Vista previa:** todavía no hay botón. Se agrega con las pantallas públicas.

## Pendiente
- El logo es el provisorio, reconstruido del sitio anterior.
- El correo de recuperación no llega hasta conectar Brevo. Mientras tanto, un administrador genera el enlace desde Usuarios.

## Productos
Código en `features/products`. Un producto se crea con sus datos comunes y después aparecen las demás pestañas. La pestaña abierta está en la dirección.
- **Tres formas de guardar:** General y cada sitio son formularios con su botón. Líneas, modelos y variantes se guardan de a uno, al momento, con `PartsCard`. Colores, archivos, filtros y relacionados se guardan como lista completa, con `usePartDraft`, que usa el `useListDraft` común.
- **Dos personas a la vez:** antes de reemplazar una lista se mira si otra persona la cambió. Si es así, avisa una vez; guardar de nuevo deja la propia. La comparación la hace el panel justo antes de enviar: dos personas que guarden en el mismo instante todavía pueden pisarse.
- **Sin guardar:** cada parte lo informa con `useReportUnsaved`. La pestaña lo marca y la página pregunta antes de salir.
- **Pestañas ocultas:** Filtros, si no hay atributos creados. Quien solo mira tampoco ve las vacías.
- **Números:** `NumberField` lee `1.500` como mil quinientos y `70,5` o `70.5` como setenta y medio. Lo que no entiende no se guarda, y al salir del campo muestra cómo lo leyó. Los precios se escriben en unidades y viajan en centavos.
- **Precios:** vacío significa sin precio. Se ven en los sitios solo si el producto tiene marcado «Mostrar el precio». Una variante nueva empieza «A consultar» y con impuestos sin confirmar.
- **Archivos:** se suben al momento y se asocian al guardar. La primera imagen de la galería es la portada. Un video de YouTube se agrega con su dirección.
- **Colores en uso:** no se puede dejar de ofrecer un color que usa una variante. El panel dice cuáles son y no deja guardar; la API también lo rechaza. Una variante con un color que ya no se ofrecía no impide otros cambios.
- **Errores dentro de una lista:** usar `messageAt`. El `get` de React Hook Form no encuentra nada si empieza desde una lista.
- **Agregar una pestaña:** crear su componente, sumarla a `TAB_IDS` y a la lista de `ProductPage`, y nombrar sus partes sin guardar con el nombre de la pestaña.

## Catálogo y base común de contenido
Código en `features/content` (lo común), `features/catalog` y `features/media`.
- **Base común:** categorías, líneas, colores y las secciones de contenido comparten listado, papelera, orden, ficha, estados y permisos. Lo que cambia entre ellas está en `features/catalog/sections.ts`.
- **Solo lectura:** `ContentKind` describe lo que se lista y se publica. `ContentSection` le suma lo que hace falta para editar. Una sección sin `texts.create` no se crea ni se edita, y `canEdit` lo decide fila por fila. Su ficha usa `ContentLoader` y `ContentView`.
- **Menú de cada fila:** `RowMenu` ofrece editar o ver, publicar, archivar, destacar en la portada, duplicar, ver el historial y eliminar, según la fila y los permisos. Duplicar aparece si la sección define `copy`: crea un borrador con otra dirección, sin los textos para buscadores ni la dirección del sitio anterior. Lo que se guarda aparte no se copia, y el aviso lo dice: la galería de obras y novedades, y los filtros de una categoría. Los productos usan `ProductMenu`, que publica o archiva en cada sitio y no duplica.
- **Sitios:** `SiteFilter` elige el sitio de un listado y `SiteBadges` lo muestra, siempre con el mismo color. Líneas y colores pueden usarse en uno o en los dos, con `SitesField`. La ficha de un producto ofrece solo los de sus sitios, más los que ya tenía elegidos.
- **Buscadores:** con el título o el resumen vacíos, `SeoFields` muestra el texto que se va a usar y cómo queda el resultado. Lo calcula `defaultSeo`, de `@repo/schemas`. **Los sitios públicos tienen que usar la misma función**, así el panel no promete otra cosa.
- **Agregar otra sección igual:** 1) definir su `ContentSection`; 2) crear su listado con `ContentListPage`, sumando columnas y filtros; 3) crear su ficha con `ContentEditor`, sumando los campos; 4) crear sus tres rutas y su lugar en el menú.
- **Guardar:** `useSaveForm` envía solo los campos que cambiaron, para no pisar lo que otra persona haya guardado en los demás. Si llegan datos nuevos con la ficha abierta, se ven en los campos que nadie tocó. Si dos cambian el mismo campo, queda el último. Las comparaciones usan `isSame`: la base devuelve las claves de un objeto en otro orden y comparar su texto daría cambios falsos.
- **Validación:** `formResolver` usa el schema compartido y traduce sus mensajes. Un mensaje nuevo escrito en `@repo/schemas` se agrega a `TRANSLATIONS`; si no, puede aparecer en inglés.
- **Textos largos:** `MarkdownField` muestra un editor visual y guarda Markdown. Abrir un texto no lo modifica. Tablas, imágenes, HTML y títulos de primer nivel dentro del Markdown no se admiten y se pierden al editar. Un párrafo que empieza como una lista, por ejemplo `- ` o `2024. `, se abre después como lista.
- **Descripción de las fotos:** es obligatoria al subir, una por foto, y la API rechaza la que no la tenga. Una anterior sin descripción muestra «Falta la descripción».
- **Imágenes:** `ImageField` pide la dirección de envío, manda el archivo y lo confirma. No hay biblioteca: al quitar o cambiar una imagen, la anterior queda guardada sin uso.
- **Ordenar:** `SortableList` permite arrastrar o usar los botones, que son la forma de hacerlo con teclado. La fila solo se mueve hacia arriba y abajo, dentro de su lista. `OrderDialog` ordena cada grupo por separado, por ejemplo las categorías dentro de otra.
- **Atributos:** no tienen papelera ni estados. Sus opciones se guardan al momento y solo un administrador los borra. Los filtros de una categoría se guardan aparte de sus datos.

## Pedidos e Inicio
Código en `features/orders` y `features/home`.
- **Quién puede qué:** `order-permissions.ts` decide los botones. Repite las reglas de la API, que es la que manda: ver `docs/backend/pedidos.md`.
- **Dos personas a la vez:** si otra cambió el pedido, el panel lo avisa y muestra cómo quedó. No pisa el cambio, tampoco al asignar.
- **Pedidos nuevos:** los listados se actualizan solos cada minuto mientras la pestaña está a la vista.
- **Fechas del filtro:** son días de la Argentina y el último se incluye completo.
- **Textos:** los estados y resultados están en `packages/schemas/src/orders/order-labels.ts`, compartidos con la exportación.
- **Exportar:** `downloadFile` pide el archivo con la sesión y muestra el error si falla. Usa los mismos filtros que se ven.
- **Sin guardar:** `UnsavedChanges` pregunta antes de salir de una página con algo escrito. Va dentro del formulario. No pregunta con el botón «Salir» ni cuando la sesión termina sola.
- **Registros del servidor:** la búsqueda queda en la dirección y puede ser un nombre o un correo. Al desplegar, el proxy del panel no tiene que guardar la parte de la dirección que sigue a `?`.
- **Inicio:** cifras del día, accesos rápidos, pedidos nuevos, propios en seguimiento y correos fallidos, según los permisos. También el contenido sin publicar de cada sección, con enlace a su listado.

## Consultas
Código en `features/inquiries`. Lista los mensajes del formulario de contacto y los marca como respondidos. Inicio muestra cuántas hay nuevas. Cómo se reciben, en `docs/backend/consultas.md`.

## Auditoría y correos
Código en `features/audit` y `features/emails`. Las dos secciones son solo del administrador.
- **Auditoría:** quién cambió qué y cuándo, con filtros y el valor anterior y nuevo de cada campo. «Ver todo su historial» muestra lo que pasó con un solo elemento.
- **Textos:** `audit-texts.ts` traduce elementos, acciones, campos y valores. Un campo sin traducir se ve con su nombre técnico: al agregar un campo a la API, sumarlo a `FIELD_LABELS`.
- **Lo que no se ve:** los datos personales de una reseña figuran como cambiados, sin su contenido. Las listas de variantes o archivos indican la cantidad, no cada diferencia.
- **Correos:** estado de cada envío. Después de seis intentos queda fallido y se reintenta a mano. Inicio avisa cuando hay alguno.
- **En producción**, los correos quedan pendientes hasta conectar Brevo.
