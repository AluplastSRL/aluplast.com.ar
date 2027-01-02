# API

Código en `apps/api/src`. Prefijo `/api/v1`. Fuera de producción, el listado completo de rutas, permisos y formatos está en `/api/v1/openapi.json`.

## Estructura
| Carpeta | Qué contiene |
|---|---|
| `app.ts` | Orden de los controles y registro de las rutas |
| `core/` | Piezas comunes: errores, rutas, auditoría, búsqueda, límites y ciclo de publicación |
| `auth/` | Ingreso y permisos. Ver [acceso-y-permisos.md](acceso-y-permisos.md) |
| `features/<tema>/*.routes.ts` | Rutas: validan, llaman al servicio y responden |
| `features/<tema>/*.service.ts` | Reglas y consultas. No conocen HTTP |

## Dos grupos de rutas
- **Públicas**, `/sites/{site}/…`: solo contenido publicado, con los schemas públicos. `site` es `institutional` o `design`.
- **Panel**, `/admin/…`: exigen sesión y permiso.

## Ciclo del contenido
`core/content-service.ts` y `core/content-routes.ts` dan las mismas rutas a categorías, líneas, terminaciones y las secciones de contenido.

| Acción | Ruta | Efecto |
|---|---|---|
| Crear | `POST /admin/x` | Borrador |
| Editar | `PATCH /admin/x/{id}` | Si está publicado, se ve de inmediato |
| Publicar / archivar | `POST /admin/x/{id}/publish` o `/archive` | Se muestra / se oculta |
| Eliminar | `DELETE /admin/x/{id}` | Va a la papelera |
| Restaurar | `POST /admin/x/{id}/restore` | Vuelve oculto: como borrador si nunca se publicó, como archivado si fue público. Solo `admin` |
| Borrar | `POST /admin/x/{id}/purge` | Definitivo, desde la papelera. Solo `admin`. 409 si está en uso |
| Ordenar | `POST /admin/x/reorder` | Guarda el orden de los `ids` enviados. Lo nuevo queda al final |

La papelera se lista con `?deleted=true`. Lo que está en ella no se puede editar: responde 404. Donde ya estaba usado puede quedar, pero no se puede agregar.

El listado de categorías trae cada una de primer nivel seguida de las que contiene. Los atributos y sus opciones no tienen papelera ni estados: se ordenan con `/admin/attributes/reorder` y `/admin/attributes/{id}/options/reorder`, que piden la lista completa y responden 409 si cambió.

## Productos
- `POST /admin/products` crea el producto. Se agrega a cada sitio con `/publications` y se publica por separado.
- Líneas, modelos y variantes se agregan de a uno y lo nuevo queda al final. Se ordenan con `/admin/products/{id}/lines/reorder`, y lo mismo con `models` y `variants`: piden la lista completa y responden 409 si cambió. Terminaciones, atributos, archivos y relacionados se reemplazan completos con `PUT`, y el orden enviado es el que se muestra. Quitar una terminación que usa una variante responde 400 en `finishes`.
- Un producto relacionado que está en la papelera puede quedar, pero no se puede agregar.
- Cada video de YouTube se guarda una sola vez. Volver a agregarlo devuelve el mismo archivo, con su título. Si está en la papelera, lo saca solo quien puede restaurar; al resto le responde 403.
- Todo cambio devuelve el producto completo, salvo el borrado definitivo.
- Un producto se ve si su publicación está publicada y no está en la papelera.
- Ocultar una línea o una terminación oculta también las variantes que la usan, y sus fotos y colores en la ficha, los listados y los filtros. Ocultar una categoría oculta a sus hijas.
- Los precios solo salen si el producto tiene `showsPrice`. `priceFrom` es `null` si hay variantes en monedas distintas.

## Búsqueda pública
`GET /sites/{site}/products` acepta `q`, `category`, `line`, `structure`, `fabric`, `finish`, `featured`, `sort`, `page`, `pageSize` y `attr.<clave>=<valor>`. `line`, `structure`, `fabric` y los atributos se pueden repetir.
- Valores del mismo atributo se suman; filtros distintos se combinan.
- Una categoría incluye a sus hijas.
- `facets` trae las opciones con su cantidad. Cada una se calcula sin su propio filtro, para poder cambiar la elección. `total` son los productos que tienen alguna.
- Los filtros son los de la categoría; si no tiene, los de su madre; si tampoco, todos los atributos filtrables. Uno desconocido responde 400.

## Contenido
Usan el ciclo común: `projects`, `news`, `services`, `branches`, `partners`, `faqs` y `reviews`, en `features/content`.
- Obras y novedades tienen galería: `PUT /admin/projects/{id}/media` reemplaza la lista y el primer archivo es la portada.
- Novedades: las dos clases tienen página, así que `slug` es obligatorio. `social_post` guarda además la dirección original. El tipo no cambia y va siempre en el `PATCH`, que solo acepta artículos: de una publicación de una red solo cambia la galería. La fecha visible es `publishedAt` y se puede editar.
- Reseñas: no tienen `PATCH`. Se crean, publican, ordenan y borran, pero nadie cambia lo que escribió un cliente.
- Sucursales, empresas y reseñas son comunes a los dos sitios. Una reseña de una sucursal oculta se ve sin nombrarla.
- Bloques fijos (portada, trayectoria, contacto y otros): `PUT /admin/sites/{site}/contents/{key}` reemplaza el bloque y se ve de inmediato. No tienen borrador. Cada clave tiene su forma en `SITE_CONTENT_SCHEMAS`; para sumar uno se agrega ahí y su componente en el sitio.
- `GET /sites/{site}/sitemap` lista las páginas publicadas y `GET /sites/{site}/redirects` las redirecciones que el sitio debe aplicar.

## URLs y redirecciones
`packages/schemas/src/content/paths.ts` define el primer tramo de cada URL. Es **provisorio** hasta revisar Search Console.
- Cambiar la URL de algo publicado crea su 301 y corrige las que apuntaban a la anterior.
- Publicar una página elimina la redirección que salía de esa misma URL, porque la taparía.
- La dirección vieja se guarda siempre con barra final, salvo que sea un archivo como `/a.html`. El sitio trata igual a las dos formas.
- Una redirección manual no puede salir de una página publicada ni llegar a otra redirección, y las que llegaban a su origen pasan directo al destino. No se controlan las páginas fijas de cada sitio, como `/contacto/`.
- Quitar un producto de un sitio o borrarlo no toca las redirecciones que llegaban a él: quedan apuntando a un 404 y hay que corregirlas a mano.

## Archivos
1. `POST /admin/media/uploads` devuelve dónde enviar el archivo.
2. El navegador lo envía a esa dirección.
3. `POST /admin/media/{id}/confirm` comprueba el contenido real. Antes de eso no se puede usar, y después la dirección de envío ya no sirve.

En desarrollo se guardan en `MEDIA_DIRECTORY`. En producción la subida responde 503 hasta conectar Cloudinary: se agrega otra implementación de `MediaStorage` en `features/media/storage.ts`. Los videos de YouTube se cargan con `POST /admin/media/youtube`.

Un archivo en uso no se puede eliminar. Una tabla nueva que use archivos se agrega a `REFERENCES` en `media.service.ts`.

## Auditoría
`GET /admin/audit-events` lista los cambios, el más reciente primero, con filtros por persona, acción y elemento.
- `subject` trae el nombre actual, el sitio y el `id` del elemento cuya página lo muestra: el de una publicación es su producto. Se arma en `features/audit/audit-subjects.ts`; una entidad nueva se agrega ahí.
- Un borrado definitivo guarda el nombre en `changes`, con `lastName`, porque después no queda de dónde leerlo. En ese caso `subject.id` es `null`.
- El autor de una reseña no se nombra ni se guarda nunca. Los campos privados se registran como cambiados, sin su valor.

## Vista previa
`POST /admin/previews` devuelve un enlace firmado que vence a los 30 minutos y muestra un solo borrador en `GET /previews/{entity}/{token}`, con la forma de su página pública. Sirve para `product`, `project`, `news`, `service` y `branch`.

## Límites y compresión
Al superar un límite, la API responde 429 con `Retry-After`.

| Qué | Límite | Por |
|---|---|---|
| Todo lo que está bajo `/api` | 1200 pedidos por minuto | Dirección |
| Exportar pedidos, CSV y PDF juntos | 10 por minuto | Usuario |
| Enviar un pedido desde el sitio | 10 cada 10 minutos | Dirección |
| Ingreso y cambio de contraseña | 5 por minuto cada uno | Dirección |
| Pedir la recuperación | 5 cada 15 minutos | Dirección |
| Elegir una contraseña con un enlace | 10 por minuto | Dirección |

- Se agregan con `rateLimit`, de `core/rate-limit.ts`. Los contadores viven en memoria: suponen un solo proceso y se reinician con él.
- **Los sitios públicos** se identifican con `SITE_KEY` en la cabecera `x-site-key`. El límite general no cuenta sus lecturas de contenido (`GET /sites/…`), porque todas llegan desde la misma dirección. A cambio, el sitio limita a cada visitante a 300 páginas por minuto (`apps/web/src/middleware.ts`). Por eso el sitio no arranca con `SITE_KEY` y sin `CLIENT_IP_HEADER`. Una clave equivocada no se rechaza: cuenta para el límite y queda un aviso en el registro. Los demás límites siguen igual. El sitio Design tiene que hacer lo mismo cuando se construya.
- La dirección del visitante depende de `CLIENT_IP_HEADER`. **Definirla al desplegar:** en producción, sin ella, el límite general no se aplica, porque todas las visitas compartirían uno solo. Ver [acceso-y-permisos.md](acceso-y-permisos.md).
- Es una defensa contra abusos, no contra un ataque distribuido: eso se frena antes, en el proxy o la red.
- Un cuerpo JSON admite hasta 1 MB. Los archivos tienen su propio tope.
- El JSON y el CSV de `/api/v1` viajan comprimidos con gzip. El PDF, las imágenes y las respuestas de acceso, no.

## Errores
`{ "error": { "code", "message", "fields" } }`. Códigos en `ERROR_CODES` de `packages/schemas`. Un error inesperado responde `internal` y registra tipo, código de PostgreSQL y ubicación, nunca su mensaje. `X-Request-Id` permite encontrarlo en los registros.

## Agregar una ruta
1. Definir la entrada y la respuesta en `packages/schemas`.
2. Escribir la regla en el servicio. Los cambios van en una transacción junto con `recordAudit`.
3. Registrar la ruta con `adminRoute` o `publicRoute`. `registerContentRoutes` cubre el ciclo completo.
4. Agregar el router en `app.ts`.
5. Probarla con `createTestApi` y `createPanel`, de `apps/api/test/support.ts`.
