# Arranque técnico (F00-04, F01-01, F01-02)

Fecha: 30/12/2026. Actualizado: 31/12/2026. El backend está descripto en `docs/backend/README.md`. No existe diseño aprobado ni despliegue.

## Inicio rápido

Requisitos: Node 22.23.4 o posterior (línea 22), pnpm 11.29.1 (fijado en `packageManager`) y Docker con Compose.

```sh
pnpm install --frozen-lockfile
pnpm db:start
pnpm dev
```

| App | URL | Qué es |
|---|---|---|
| web | http://localhost:4321 | Sitio institucional (Astro SSR + React) |
| design | http://localhost:4322 | Catálogo Design (Astro SSR + React) |
| admin | http://localhost:4323 | Panel (TanStack Start) |
| api | http://localhost:4324/health y /ready | API (Hono) |

`/health` indica que el proceso vive. `/ready` devuelve 503 si PostgreSQL no responde. PostgreSQL escucha solo en `127.0.0.1:5440`; las credenciales del Compose son de desarrollo local.

### Problemas conocidos

- **Versión de pnpm.** Se fijó la línea 11, la misma que usa Hospeda. Con pnpm 12, un pnpm 10 global que cambia de versión automáticamente deja el ejecutable sin instalar y Turbo falla con `Exec format error`.
- **`pnpm dev` y agentes de IA.** Astro 7 puede dejar el servidor de desarrollo en segundo plano si detecta un agente. Se detiene con `pnpm exec astro dev stop` dentro de `apps/web` y `apps/design`.
- **Pruebas e2e.** La primera vez hay que descargar el navegador: `pnpm --filter @repo/e2e exec playwright install --only-shell chromium`.

## Comandos

| Comando | Función |
|---|---|
| `pnpm dev` | Levanta las cuatro apps en modo desarrollo |
| `pnpm build` | Compila las cuatro apps |
| `pnpm lint` / `pnpm format` | Biome: verificar / formatear |
| `pnpm typecheck` | TypeScript estricto y `astro check` |
| `pnpm test` | Pruebas unitarias con red externa bloqueada |
| `pnpm test:integration` | Pruebas contra PostgreSQL (requiere `pnpm db:start`) |
| `pnpm test:e2e` | Compila y prueba en el navegador el arranque de las cuatro apps y los recorridos del panel, con una base temporal |
| `pnpm db:start` / `pnpm db:stop` | PostgreSQL local |
| `pnpm db:migrate` / `pnpm db:seed` | Migraciones pendientes / datos ficticios locales |
| `pnpm db:generate --name <cambio>` | Crea una migración |
| `pnpm admin:create` | Crea el primer administrador del panel |
| `pnpm legacy:load` | Carga los datos del sitio anterior y un usuario de prueba por rol, solo en local o staging. Guía en `scripts/legacy-catalog/README.md` |
| `pnpm guards` | Aislamiento del SDK de Cloudinary, URLs de proveedores, booleanos mal convertidos y credenciales en el código |
| `pnpm guard:build` | URLs de proveedores en la salida compilada (falla si no hay salida) |

## Dependencias entre paquetes

```mermaid
graph TD
    web[apps/web] --> config[packages/config]
    web --> media[packages/media]
    design[apps/design] --> config
    design --> media
    api[apps/api] --> config
    api --> db[packages/db]
    api --> logger[packages/logger]
    api --> schemas
    admin --> schemas
    db --> pg[(PostgreSQL)]
    db --> schemas[packages/schemas]
    schemas -.-> testing
    admin[apps/admin] --> config
    e2e[e2e] -.-> testing[packages/testing]
    api -.-> testing
    config -.-> testing
    db -.-> testing
    logger -.-> testing
    media -.-> testing
    guards[scripts/guards] -.-> testing
```

Las líneas punteadas son dependencias solo de pruebas. `admin` incluye `packages/config` y `packages/schemas` en su compilación. `e2e` usa `packages/db` y el código de acceso de `apps/api` para preparar su base. `scripts/legacy-catalog` usa `packages/schemas`, y `apps/api` lo usa en una prueba de integración.

## Variables de entorno por app

Cada app tiene un `.env.example` sin secretos. Para cambiar un valor local, copiarlo como `.env` en la misma carpeta y reiniciar `pnpm dev`. El archivo es opcional: sin él se usan los valores de la tabla.

- `pnpm dev` carga el `.env` de cada app mediante `packages/config`. Las variables ya definidas en la terminal tienen prioridad.
- La compilación, `start` y las imágenes Docker no cargan estos archivos: reciben las variables del entorno (Coolify).
- `.env` está ignorado por Git. `.env.example` se versiona y nunca lleva valores reales.

| App | Variable | Valor local | Obligatoria |
|---|---|---|---|
| web | `HOST` / `PORT` | `127.0.0.1` / `4321` | No |
| web | `API_URL`, `DESIGN_URL`, `WEB_URL` | `http://localhost` y su puerto | Sí. En desarrollo se completan si faltan |
| web | `ALLOW_INDEXING` | `false` | No. Con `true`, los buscadores pueden mostrar el sitio |
| web | `API_CACHE_SECONDS` | `0` | No (predeterminado `60`, y `0` en desarrollo) |
| design | `HOST` / `PORT` | `127.0.0.1` / `4322` | No |
| design | `MEDIA_MODE` | `local` | No (predeterminado `local`) |
| design | `CLOUDINARY_CLOUD_NAME` | sin valor | Solo con `MEDIA_MODE=cloudinary` |
| admin | `HOST` / `PORT` | `127.0.0.1` / `4323` | No |
| admin | `API_URL` | `http://localhost:4324` | Sí. En desarrollo se completa si falta |
| api | `HOST` / `PORT` | `127.0.0.1` / `4324` | No |
| api | `DATABASE_URL` | `postgres://aluplast:aluplast@127.0.0.1:5440/aluplast` | Sí (`pnpm dev` usa este valor si falta) |
| api | `LOG_LEVEL` | `info` | No |
| api | `NODE_ENV` | `development` | No. Sin valor equivale a `production` |
| api | `AUTH_SECRET` | aleatorio en cada arranque | Sí. En desarrollo se genera si falta |
| api | `API_URL`, `ADMIN_URL`, `WEB_URL`, `DESIGN_URL` | `http://localhost` y su puerto | Sí. En desarrollo se completan si faltan |
| web, api | `CLIENT_IP_HEADER` | sin valor | Solo detrás de un proxy propio |
| web, api | `SITE_KEY` | sin valor | No. El mismo secreto en las dos, de 32 caracteres o más |
| api | `ORDER_NOTIFICATION_EMAILS` | sin valor | No |
| api | `MEDIA_DIRECTORY` | `.media` | No |

En las imágenes Docker, `HOST` es `0.0.0.0`. No hay secretos de compilación. Sentry no está instalado, por lo que no puede inicializarse.

## Aislamiento de proveedores

- `packages/testing` rechaza en las pruebas toda conexión TCP a un host no local. Las pruebas e2e aplican el mismo bloqueo a los servidores y, en el navegador, abortan pedidos externos.
- `packages/media` es el único punto de entrada de imágenes. En modo `local` devuelve un marcador de posición. El SDK de Cloudinary no está instalado.
- `scripts/guards` tiene pruebas que demuestran que cada guard falla con un caso malo y pasa con uno bueno.
- Límite: el bloqueo de red cubre Node en pruebas. No cubre la compilación.

## Imágenes Docker

Cada app tiene un `Dockerfile` multietapa, con usuario `node` y healthcheck. El contexto es la raíz del repositorio:

```sh
docker build -f apps/api/Dockerfile -t aluplast-api .
```

## Versiones

Node 22.23.5 en imágenes y CI, pnpm 11.29.1, Turbo 2.11.18, Biome 2.6.12, Astro 7.5.5, TanStack Start 1.170.3, Vite 8.4.6, Hono 5.0.7, Drizzle 0.45.4, Vitest 5.1.2, Playwright 1.66.1, PostgreSQL 17.

- TypeScript queda en 6.0.3: `@astrojs/check` no admite TypeScript 7.
- Se agregó `srvx` 1.0.11 para servir la compilación de admin, según la guía de despliegue de TanStack Start.
- Hono 5 ya no incluye el adaptador de Node; se usa `@hono/node-server`.
- `pnpm-workspace.yaml` aprueba de forma explícita solo el script de instalación de `esbuild`. pnpm agregó excepciones de antigüedad mínima para versiones recientes (`minimumReleaseAgeExclude`); conviene revisarlas.

## Convenciones de Hospeda

Referencia: `qazuor/hospeda`, commit `f7c1f112c079`.

| Archivo en Hospeda | Adoptado | Rechazado o cambiado |
|---|---|---|
| `packages/biome-config/biome.json` | 4 espacios, ancho 100, comillas simples, sin comas finales, `noExplicitAny`, variables e imports sin uso como error | Reglas `nursery`, excepciones puntuales de sus componentes; JSON con 2 espacios; se agregó `noDefaultExport` |
| `turbo.json` | Tareas con dependencias explícitas, `dev` persistente sin caché | Listas de variables, shards y tareas propias de su dominio |
| `package.json` | Scripts raíz sobre Turbo, pnpm fijado, guards como comandos | `syncpack`, cobertura, CLI propia, app móvil |
| `scripts/check-cloudinary-isolation.sh` | Solo `packages/media` puede importar el SDK | Reescrito en TypeScript, con un solo camino de búsqueda y pruebas |
| `scripts/check-bare-cloudinary-img.sh` | Evitar URLs de Cloudinary fuera del adaptador | Generalizado a URLs literales de todos los proveedores |
| `scripts/check-local-media-placeholders.sh` | Marcadores locales y cero pedidos a Cloudinary en CI | No se portan sus invariantes: dependen del código de Hospeda |
| `.husky/`, `commitlint.config.js` | Controles al commitear: lint, credenciales y formato del mensaje | Sin husky, commitlint ni lint-staged: `.githooks` y dos funciones con pruebas. Se agregó el rechazo de atribuciones a herramientas |
| `scripts/check-no-disabled-tests.ts` | Prohibir pruebas desactivadas | Regla nativa de Biome (`noSkippedTests`) |
| `scripts/check-no-coerce-boolean.ts` | Prohibir `z.coerce.boolean()` | Una expresión en `scripts/guards` |
| `apps/api/Dockerfile` | Multietapa, Node 22 Alpine, usuario `node` | Simplificado: la API se empaqueta en un solo archivo |

No se adopta el objetivo de 90 % de cobertura.

## Diferido

| Elemento | Motivo |
|---|---|
| `packages/email` | No hay envíos todavía |
| `packages/storage` | No hay backups todavía |
| `packages/ui`, `packages/design-tokens` | No hay diseño aprobado |
| SDK de Cloudinary y Sentry | Sin consumidor |
| Guards de migraciones aditivas y orden (Hospeda) | Sin incorporar. Hay una sola migración y ninguna base en producción. Evaluarlos antes del primer despliegue |
| Guards de permisos por ruta (Hospeda) | Incorporado: `adminRoute` exige declararlo y una prueba recorre las rutas |
| Lighthouse y accesibilidad en CI (Hospeda) | Para los sitios, necesitan páginas reales (F07 y F12). El panel tiene su control en `e2e/tests/quality.test.ts` |
| CodeQL y actualización automática de dependencias | Evaluar cuando el CI funcione; CodeQL puede tener costo en un repositorio privado |
| e2e en CI | Incorporado con el panel. Descarga el navegador en cada ejecución |

## Propuesta de Coolify (NO aplicada)

No se creó ni modificó nada en ningún servidor. Requiere autorización y resolver D01 (repositorio privado) y D02 (convivencia con la producción actual).

| Recurso | Configuración propuesta |
|---|---|
| Base de datos | PostgreSQL 17 administrado por Coolify, sin puerto público, volumen propio |
| api | Build por Dockerfile `apps/api/Dockerfile`, contexto raíz, puerto 4324, healthcheck `/health` |
| web | `apps/web/Dockerfile`, puerto 4321, healthcheck `/health/`, necesita `API_URL`, `DESIGN_URL` y `WEB_URL` |
| design | `apps/design/Dockerfile`, puerto 4322, healthcheck `/` |
| admin | `apps/admin/Dockerfile`, puerto 4323, healthcheck `/`, necesita `API_URL` |
| Entorno | Staging aislado; variables cargadas en Coolify como secretos de ejecución |
| Despliegue | Staging automático desde Git; producción solo con aprobación explícita |

Los pasos del primer despliegue están en `docs/despliegue.md`.

La disponibilidad (`/ready`) conviene monitorearla aparte: usarla como healthcheck reiniciaría la API ante una caída de la base. Falta decidir los dominios y evaluar si compilar en el mismo VPS alcanza en recursos.
