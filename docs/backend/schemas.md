# Schemas compartidos (`packages/schemas`)

Única fuente de enums, validaciones, tipos y permisos. Solo depende de Zod y no usa código de servidor, por lo que puede importarse desde el navegador.

```ts
import { type Product, productInsertSchema } from '@repo/schemas';
```

## Organización

| Carpeta | Contenido |
|---|---|
| `enums.ts` | Conjuntos cerrados. Los arreglos también crean los enums de PostgreSQL |
| `common/` | Campos, medidas, dinero, paginación, errores y parámetros HTTP |
| `access/` | Usuarios y matriz de permisos por rol |
| `media/` | Archivos, límites de subida y galerías |
| `catalog/` | Categorías, líneas, terminaciones, atributos, productos y sus partes |
| `content/` | Proyectos, novedades, servicios, sucursales, asociados, preguntas, reseñas, bloques fijos y redirecciones |
| `inquiries/` | Consultas del formulario de contacto |
| `orders/` | Pedido, productos pedidos e historial |
| `system/` | Auditoría y correos pendientes |

## Nombres

| Sufijo | Significado |
|---|---|
| `xSchema` | Fila completa. Coincide con la tabla |
| `xInsertSchema` | Alta. Rechaza campos desconocidos y los que escribe el servidor |
| `xUpdateSchema` | Cambio parcial. Rechaza un cuerpo vacío |
| `xReplaceSchema` | Reemplazo completo de una lista, como las fotos de un producto |
| `xIdParamsSchema`, `xParamsSchema` | Parámetros de ruta. El borrado usa el identificador |
| `xListQuerySchema` | Filtros, orden y paginación de un listado |
| `xAdminResponseSchema`, `xAdminDetailSchema` | Respuestas del panel |
| `xPublicResponseSchema` | Respuesta pública |

Los tipos se infieren siempre: `export type X = z.infer<typeof xSchema>`.

## Reglas
- **Sin valores por defecto en altas ni cambios.** En Zod 4, un campo con `.default()` también aparece en `.partial()` y una edición pisaría datos sin querer. Los valores iniciales los pone la base. Solo las consultas (`page`, `pageSize`, `sort`) tienen valores por defecto.
- **`status` no se edita.** Publicar y archivar son acciones propias de la API.
- **Campos que no cambian:** sitio de una categoría o un contenido, tipo de terminación, tipo de atributo y tipo de novedad.
- **Líneas y terminaciones:** `sites` se puede cambiar. Es para ordenar el catálogo en el panel: no oculta nada de un producto publicado.
- **Textos para buscadores:** `null` significa automático. Panel y sitios lo calculan con `defaultSeo`, en `common/seo.ts`.
- **Fotos:** una imagen exige `altText`. En videos y documentos es opcional.
- **Precio:** importe y moneda se envían juntos. `null` en ambos significa «sin precio».
- **Medidas:** `set`, `range` o `text`. `text` conserva lo que no se pudo interpretar.
- **Bloques fijos:** cada clave de `SITE_CONTENT_SCHEMAS` tiene su forma. Validar con `parseSiteContent`. Los campos terminados en `MediaId` son archivos.
- **Pedidos:** el alta no admite precios. Los datos personales no van a registros ni respuestas públicas.
- **Booleanos en la URL:** `booleanQuerySchema`. `z.coerce.boolean()` está prohibido.
- **Filtros por atributo:** llegan como `attr.<clave>=<valor>` y se leen con `parseAttributeFilters`.
- **Textos de una línea:** usar `singleLine`. Rechaza saltos de línea, que podrían alterar correos o exportaciones.
- **`meta({ id })`** da nombre al schema en el documento OpenAPI. No puede repetirse.

## Agregar una entidad
1. Agregar sus enums en `enums.ts`.
2. Crear `x.schema.ts` en la carpeta que corresponda, con los sufijos de la tabla.
3. Exportarlo en `index.ts`.
4. Las pruebas de `contracts.test.ts` la incluyen por su nombre. Agregar sus reglas propias en `domain.test.ts`.
5. Si se guarda, crear la tabla y su migración.
