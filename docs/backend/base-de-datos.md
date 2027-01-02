# Base de datos (`packages/db`)

PostgreSQL 17 con Drizzle. Las tablas usan los enums y tipos de `@repo/schemas`; las columnas se nombran en `snake_case` de forma automática.

## Comandos

| Comando | Función |
|---|---|
| `pnpm db:start` | Levanta la base local |
| `pnpm db:migrate` | Aplica las migraciones pendientes |
| `pnpm db:seed` | Carga datos ficticios. Solo funciona sin productos y con una base local. Rechaza direcciones con parámetros, que podrían desviar la conexión |
| `pnpm db:generate --name <cambio>` | Crea la migración a partir de las tablas |

Sin `DATABASE_URL` se usa la base local. Las migraciones se versionan en `packages/db/migrations`: no se editan después de llegar a `main`.

## Organización

| Archivo de `src/schema` | Tablas |
|---|---|
| `access.ts` | `users`, `sessions`, `accounts`, `verifications` (propias de Better Auth) |
| `media.ts` | `media_assets` |
| `catalog.ts` | Categorías, líneas, terminaciones, atributos, productos y publicaciones |
| `product-parts.ts` | Líneas, modelos, variantes, terminaciones, atributos, archivos y relaciones de un producto |
| `content.ts` | Proyectos, novedades, servicios, sucursales, asociados, preguntas, reseñas, bloques fijos y redirecciones |
| `inquiries.ts` | Consultas del formulario de contacto |
| `orders.ts` | Pedidos, productos pedidos, historial y secuencia de la referencia |
| `system.ts` | Auditoría y correos pendientes |

`src/client.ts` crea la conexión y define `Database`, que acepta tanto la base como una transacción abierta.

## Reglas que garantiza la base
- **Sitios:** una categoría, su superior y las publicaciones que la usan son del mismo sitio.
- **Productos:** una publicación por sitio. Las partes de un producto no se mezclan con las de otro.
- **Líneas y terminaciones:** `sites` dice en qué sitios se usan. Al menos uno; al crearlas, los dos.
- **Variantes:** una terminación de cada tipo. Importe y moneda van juntos.
- **Direcciones:** el `slug` es único por sitio. En la papelera sigue reservado hasta el borrado definitivo, así restaurar nunca falla.
- **Archivos en uso:** no se pueden borrar definitivamente. Los de un bloque fijo se repiten en `site_content_media`, que la API actualiza al guardarlo.
- **Pedidos:** clave de idempotencia única. «En seguimiento» exige vendedor; «cerrado» exige vendedor, resultado y fecha.
- **Pedidos e historial:** borrar un producto deja `product_id` en `null` y conserva la copia guardada en `snapshot`.

## Reglas que cuida la API
La base no puede garantizarlas. Cada una necesita su prueba en `apps/api`.
- Los usuarios se desactivan, no se borran.
- El modelo y la variante de un pedido son del producto pedido.
- Las categorías tienen dos niveles como máximo.
- Quitar una línea que tiene variantes se rechaza. Sin variantes, también se quitan sus fotos y colores.

## Fechas
`utcTimestamp` devuelve texto ISO 8601 en UTC, igual que los schemas. Solo las tablas de acceso usan objetos `Date`, porque Better Auth los requiere.

## Pruebas
- `test/parity.test.ts` compara cada tabla con su schema: si difieren, no compila o falla.
- `createTestDatabase()`, en `@repo/db/testing`, crea una base temporal con las migraciones aplicadas y la elimina al terminar. Usarla en toda prueba de integración: no toca la base de desarrollo.

## Agregar o cambiar una tabla
1. Cambiar el schema en `packages/schemas`.
2. Cambiar la tabla y agregarla a `parity.test.ts`.
3. Ejecutar `pnpm db:generate --name <cambio>` y leer el SQL resultante.
4. Probar las restricciones nuevas en `schema.integration.test.ts`.

Renombrar o quitar columnas con datos requiere dos pasos: primero agregar y copiar, después quitar en otra versión.
