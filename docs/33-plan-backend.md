# Plan del backend: schemas, base, acceso y API

Fecha: 31/12/2026. Estado: **aprobado el 31/12/2026**, incluidos modelo de datos, permisos y rutas. Cubre F02-01, F03-01, F03-02 y la parte de API de F05-01, F05-02, F09-01, F09-02, F11-01.

> Cambios posteriores, ya aprobados: la exportación también es en PDF, el panel se construyó según `docs/34-plan-panel.md` y un administrador puede generar un enlace de contraseña para un usuario activo. El funcionamiento actual está en `docs/backend/`.

## 1. Decisiones aprobadas
1. **Producto compartido.** Un producto se carga una vez y se publica en uno o en los dos sitios. Cada publicación tiene su URL, categorías, estado y SEO.
2. **Pedidos con seguimiento.** Nuevo, en seguimiento y cerrado, con vendedor asignado, resultado (venta, no venta, descartado), notas e historial. Todos los vendedores ven todos los pedidos; reasignan un administrador o el vendedor asignado.
3. **Edición y borrado.** Lo nuevo nace como borrador con vista previa. Los cambios sobre lo publicado salen al guardar. Archivar oculta, eliminar envía a la papelera, y solo un administrador restaura o borra en forma definitiva.
4. **Novedades.** Noticias propias y publicaciones de redes, cargadas a mano hasta tener acceso a Meta.
5. **Librerías.** `better-auth` 1.7.32, `drizzle-kit` 0.31.11 (desarrollo) y `@hono/zod-openapi` 1.7.3.

## 2. Estructura

| Ubicación | Responsabilidad | Depende de |
|---|---|---|
| `packages/schemas` (nuevo) | Enums, schemas Zod, tipos inferidos y matriz de permisos. Sin código de servidor: lo usan web, design, admin y api | `zod` |
| `packages/db` | Tablas Drizzle, migraciones, conexión y datos ficticios | `schemas` |
| `apps/api` | Acceso, permisos, servicios por funcionalidad y rutas | `schemas`, `db`, `config`, `logger` |

- Zod es la fuente de los tipos: `export type Product = z.infer<typeof productSchema>`. No se escriben tipos de dominio a mano.
- Los enums de PostgreSQL se crean a partir de los valores de `schemas`.
- Una prueba compara cada tabla con su schema para que no se separen.
- No se crea un paquete de cliente HTTP hasta que el panel o los sitios lo necesiten.

## 3. Schemas por entidad

| Schema | Uso |
|---|---|
| `xSchema` | Registro completo |
| `xInsertSchema` | Alta, sin campos que genera el servidor |
| `xUpdateSchema` | Cambio parcial. Rechaza un cuerpo vacío y campos desconocidos |
| `xIdParamsSchema` | Identificador para detalle, borrado y restauración |
| `xListQuerySchema` | Filtros, orden y paginación, con lista cerrada de valores |
| `xAdminResponseSchema` | Respuesta del panel |
| `xPublicResponseSchema` | Respuesta pública, solo con campos permitidos |

Comunes: paginación, error, dinero, medidas, SEO, slug, ordenamiento y auditoría.

## 4. Modelo de datos

| Grupo | Tablas |
|---|---|
| Acceso | `users`, `sessions`, `accounts`, `verifications` |
| Catálogo | `products`, `product_publications`, `publication_categories`, `categories`, `lines`, `product_lines`, `product_models`, `product_variants`, `variant_finishes`, `finishes`, `product_finishes`, `product_relations` |
| Filtros | `attribute_definitions`, `attribute_options`, `category_attributes`, `product_attribute_values` |
| Multimedia | `media_assets`, `product_media` (con línea o variante opcional), `project_media`, `news_media` |
| Contenido | `projects`, `news_items`, `services`, `branches`, `partners`, `faqs`, `reviews`, `site_contents`, `redirects` |
| Pedidos | `orders`, `order_items`, `order_events` |
| Sistema | `audit_events`, `email_outbox` |

Reglas:
- UUID, fechas en UTC, `created_at`, `updated_at` y `deleted_at` en lo que admite papelera.
- **Categorías** por sitio, con dos niveles y marca de destacada para el inicio. Un producto puede estar en varias.
- **Líneas:** Gamma, Mónaco, Mediterránea, NET y SOFT. `product_lines` permite una foto por línea en cada abertura.
- **Terminaciones:** colores de estructura y telas en una sola tabla, con tipo. Su disponibilidad se define por producto y, si corresponde, por línea.
- **Modelos y variantes son distintos.** Un modelo es un código técnico con medidas (mampara 4000-A). Una variante es una combinación ofrecida, con precio (sillón, estructura negra y tela gris). No se generan combinaciones automáticamente.
- **Medidas** en JSONB validado con Zod: valor fijo, conjunto, rango o texto sin interpretar. Cada fila conserva sus valores relacionados.
- **Precio** en centavos enteros y moneda explícita. `null` significa «sin precio», nunca cero.
- **`site_contents`** guarda portada, trayectoria y textos fijos: una fila por sitio y clave, con un schema por clave. No es un constructor de páginas.
- **`redirects`:** cambiar la URL de algo publicado crea su 301 y evita cadenas. Las duplicadas del sitio anterior no se cargan hasta revisar Search Console.
- Dato comercial desconocido: `null`. La migración no incorpora datos del sitio anterior.

## 5. Acceso y permisos
- Better Auth dentro de la API, con email y contraseña. Registro público deshabilitado. Cookies `HttpOnly`, `Secure` en producción y `SameSite=Lax`.
- El primer administrador se crea con un comando local que pide la contraseña y no la guarda en archivos.
- **Invitación:** el administrador crea el usuario y se genera un enlace de un solo uso para definir la contraseña. Hasta conectar el correo, el panel muestra el enlace una vez para que el administrador lo envíe.
- Desactivar un usuario cierra sus sesiones. No se puede desactivar ni degradar al último administrador.

| Recurso | admin | user | comercial |
|---|---|---|---|
| Catálogo, precios y multimedia | Todo | Ver, crear, editar, publicar, archivar y eliminar | Ver |
| Contenido | Todo | Ver, crear, editar, publicar, archivar y eliminar | Sin acceso |
| Papelera: restaurar y borrar definitivamente | Sí | No | No |
| Pedidos: ver, tomar, seguir, cerrar y exportar | Sí | No | Sí |
| Redirecciones | Todo | Ver | Sin acceso |
| Usuarios y auditoría | Todo | Sin acceso | Sin acceso |

Toda ruta de administración declara su permiso. Una prueba recorre las rutas registradas y falla si alguna no lo tiene.

## 6. API
Prefijo `/api/v1`. Documento OpenAPI en `/api/v1/openapi.json`, público solo fuera de producción.

**Públicas** (solo contenido publicado):
- `GET /sites/{site}/` + `categories`, `lines`, `finishes`, `products`, `products/{slug}`, `projects`, `projects/{slug}`, `news`, `news/{slug}`, `services`, `branches`, `branches/{slug}`, `partners`, `faqs`, `reviews`, `contents`, `redirects`, `sitemap`.
- `POST /orders`.

**Acceso:** `/api/auth/*` (Better Auth) y `GET /admin/me`, que devuelve usuario y permisos.

**Administración**, bajo `/admin`:
- Catálogo y contenido: listado, alta, detalle, edición y borrado. Acciones `publish`, `archive`, `restore`, `purge` y `reorder` donde corresponda.
- Subrecursos del producto: publicaciones, líneas, modelos, variantes, terminaciones, atributos, multimedia y relacionados.
- `media`: pedir subida, confirmar, editar texto alternativo y eliminar si no está en uso.
- `orders`: listado, detalle, `take`, `assign`, `close`, `reopen`, `notes` y `export` en CSV.
- `users`: listado, invitación, rol, activar y desactivar.
- `audit-events` y `email-outbox`: consulta y reintento de correos.
- `previews`: genera un enlace firmado y de corta duración para ver un borrador. El sitio lo lee en `GET /previews/{entity}/{token}`, sin caché ni indexación.

**Errores:** `{ error: { code, message, fields? } }`, con los códigos HTTP de `docs/22`. Los nombres `orders` reemplazan a `requests`.

**Pedidos:** clave de idempotencia con hash del contenido, precio calculado por el servidor, copia inmutable de productos, límite de envíos por IP y campo trampa contra spam. Pedido, evento y correos pendientes se guardan en la misma transacción. Referencia `ALU-2027-000123`: no da acceso al pedido.

## 7. Proveedores
Ninguno se conecta en esta etapa.
- **Multimedia:** una interfaz de almacenamiento con implementación local para desarrollo. Cloudinary se agrega después sin cambiar las rutas.
- **Correo:** los mensajes quedan en `email_outbox`. En desarrollo los procesa una implementación que no envía nada. Brevo se agrega después.

## 8. Ejecución
Una rama y un PR por etapa. Cada una termina con lint, tipos, pruebas, build y guards en verde, revisión independiente del diff y documentación al día.

| Etapa | Contenido | Se considera terminada cuando |
|---|---|---|
| B0 | Este plan y las decisiones | Aprobado |
| B1 | `packages/schemas` completo | Cada entidad tiene sus schemas y pruebas de casos válidos e inválidos |
| B2 | Tablas, migraciones y datos ficticios | La migración corre sobre una base vacía y sus restricciones están probadas con PostgreSQL |
| B3 | Acceso, usuarios y permisos | Ingreso, invitación, desactivación y rechazo por rol probados |
| B4 | Base de la API, catálogo y multimedia | El panel puede administrar un producto completo; el público ve solo lo publicado |
| B5 | Contenido y redirecciones | Todas las secciones de `docs/32` tienen rutas |
| B6 | Pedidos, correos pendientes y exportación | Doble envío, precio manipulado y seguimiento probados |
| B7 | Recorrido completo y cierre | Alta, publicación, pedido y cierre probados de punta a punta |

B1 define los contratos: las demás etapas dependen de ella. B5 y B6 pueden avanzar en paralelo después de B4.

## 9. Documentación para agentes
- `docs/backend/README.md`: mapa general y dónde se cambia cada cosa.
- `docs/backend/schemas.md`, `base-de-datos.md`, `acceso-y-permisos.md`, `api.md` y `pedidos.md`: funcionamiento, reglas y cómo agregar una entidad o una ruta.
- `AGENTS.md` enlaza a esos archivos y se mantiene breve.
- Cada etapa actualiza su archivo y `docs/progreso.md` en el mismo PR.

## 10. Fuera de esta etapa
Pantallas del panel y de los sitios, importación del catálogo anterior, conexión con Cloudinary, Brevo, Google y Meta, exportación en PDF, staging y producción.

## 11. Pendiente del cliente
No bloquea la construcción: los campos admiten `null`.
- Precios, moneda, impuestos y vigencia.
- Colores por línea y combinaciones ofrecidas.
- Los 10 muebles repetidos (D04) y la «Línea Herrero».
- Destinatarios del aviso de pedidos.
- Datos obligatorios de empresa y plazo de conservación de datos personales.
