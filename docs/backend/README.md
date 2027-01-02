# Backend: mapa general

Punto de entrada para personas y agentes. El alcance y las decisiones están en `docs/33-plan-backend.md`.

| Tema | Archivo | Código |
|---|---|---|
| Enums, schemas, tipos y permisos | [schemas.md](schemas.md) | `packages/schemas` |
| Tablas, migraciones y datos ficticios | [base-de-datos.md](base-de-datos.md) | `packages/db` |
| Ingreso, usuarios, sesiones y protección de rutas | [acceso-y-permisos.md](acceso-y-permisos.md) | `apps/api/src/auth` |
| Rutas, ciclo del contenido, productos y archivos | [api.md](api.md) | `apps/api/src` |
| Consultas del formulario de contacto | [consultas.md](consultas.md) | `apps/api/src/features/inquiries` |
| Pedidos, seguimiento, exportación y correos | [pedidos.md](pedidos.md) | `apps/api/src/features/orders` y `emails` |

## Recorrido de un dato
1. `packages/schemas` define la forma y las reglas.
2. `packages/db` guarda filas con esa misma forma.
3. `apps/api` valida la entrada con el schema, aplica permisos y responde con el schema público o el del panel.
4. Los sitios y el panel importan los tipos desde `@repo/schemas`.

## Reglas transversales
- Un valor comercial desconocido es `null`. Nunca se reemplaza por cero, vacío ni un valor supuesto.
- Las respuestas públicas tienen su propio schema. No se devuelve una fila de la base.
- Las fechas son texto ISO 8601 en UTC. El dinero son centavos enteros con moneda.
