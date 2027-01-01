# Pruebas

No se exige un porcentaje de cobertura ni se mide. Se prueban las reglas, los permisos, los errores y los recorridos críticos. Todo bug se corrige con una prueba que lo reproduce.

## Qué cubre cada nivel

| Nivel | Dónde | Qué prueba | Necesita |
|---|---|---|---|
| Unitarias | `test/*.test.ts` de cada paquete | Schemas, permisos, cálculos, textos, componentes del panel | Nada |
| Integración | `test/*.integration.test.ts` de `packages/db` y `apps/api` | La API completa contra PostgreSQL, con una base temporal por archivo | `pnpm db:start` |
| Navegador | `e2e/tests` | Las cuatro apps compiladas, los recorridos del panel, el inicio institucional y el catálogo | Base y navegador de Playwright |

La red externa está bloqueada en las tres. El CI las corre en cada PR.

## Correr solo lo necesario

```sh
# Un archivo unitario de la API
pnpm --filter api exec vitest run rate-limit

# Un archivo de integración
pnpm --filter api exec vitest run --config vitest.integration.config.ts orders

# Un recorrido del navegador, con todo compilado antes
pnpm exec turbo run build
pnpm --filter @repo/e2e run test:e2e orders session
```

Las pruebas de navegador usan las compilaciones: si se cambia el panel o la API, compilar de nuevo.

## API: qué usar

`apps/api/test/support.ts`:

| Función | Para qué |
|---|---|
| `createTestApi({ config })` | API sobre una base temporal. Llamar a `drop()` al terminar |
| `api.createUser(role)` | Usuario con sesión: devuelve `cookie` |
| `api.request(ruta, opciones)` | Pedido suelto. Cada uno sale de una dirección distinta, para no chocar con los límites. Fijar `x-test-ip` para probarlos |
| `createPanel({ api, cookie })` | Cliente del panel: `panel(método, ruta, cuerpo, estadoEsperado)`. Falla si el estado no es el esperado |
| `api.logs` | Lo que se registró, para comprobar que no haya datos personales |

| Archivo | Tema |
|---|---|
| `access` | Ingreso, sesiones, enlaces, límites de intentos, usuarios |
| `catalog`, `content`, `media` | Ciclo del contenido, direcciones, archivos |
| `rules` | Lo que se rechaza porque rompería otros datos: borrar algo en uso, archivar un borrador, exportar de más |
| `orders`, `email-worker` | Pedidos, exportación, envíos y reintentos |
| `audit` | Registro de cambios |
| `legacy-load` | Carga completa del sitio anterior, repetida, y usuarios de prueba |
| `journey` | Recorrido completo, del primer administrador al pedido cerrado |

## Panel: qué usar

- Lógica y componentes en `apps/admin/test`, con Testing Library.
- Recorridos en `e2e/tests`. `support.ts` tiene la sesión de cada rol: `ADMIN_SESSION`, `EDITOR_SESSION` y `SELLER_SESSION`. Preferirlas a ingresar de nuevo: la API permite cinco ingresos por minuto.
- En las pruebas del panel, importar `test` de `support.ts`: además falla si la política de contenido bloquea algo que usa la página.
- `failures.test.ts` prueba lo que se ve cuando algo falla: sin conexión, sesión terminada, subida cortada, dato rechazado. Las fallas se simulan con `page.route`.
- `roles.test.ts` recorre las páginas de cada rol. `quality.test.ts` controla tamaño, contraste y nombres de los controles: **una página nueva se agrega a su lista**.

## Sin cubrir

- Lector de pantalla y teléfono reales.
- `pnpm admin:create` en una terminal real.
- Envío real de correos, Cloudinary y backups: no están conectados.
- Carga sostenida y varios procesos de la API a la vez.
- Los sitios públicos: hoy solo se prueba que arrancan.
