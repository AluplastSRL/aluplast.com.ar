# Aluplast: guía del repositorio

Monorepo de los nuevos sitios de Aluplast: institucional y Design, con administración y API compartidas. El backend (schemas, base, permisos y API) y el panel están construidos. De los sitios públicos están las pantallas del institucional. Faltan el sitio Design, los proveedores externos y el despliegue.

## Dónde está la información
- `docs/31-arranque-y-decisiones.md`: decisiones vigentes y gates. Prevalece ante cualquier conflicto.
- `docs/progreso.md`: estado actual, pendientes y bloqueos. Leerlo antes de empezar.
- `docs/auditoria-arranque.md`: contradicciones, riesgos y decisiones D01 a D07.
- `docs/pendientes.md`: todo lo que falta y de quién depende.
- `docs/pruebas.md`: qué cubre cada nivel y cómo agregar una prueba.
- `docs/seguridad.md` y `docs/despliegue.md`: protecciones, y pasos del primer despliegue, sin ejecutar.
- `docs/25-tareas-claude.md`: backlog inicial, para ubicar los códigos F00 a F14.
- `docs/bootstrap.md`: comandos, variables de entorno y arquitectura técnica.
- `docs/backend/README.md`: cómo funciona el backend y dónde se cambia cada cosa. Leerlo antes de tocar schemas, base o API.
- `docs/panel/README.md`: cómo funciona el panel y cómo se le agrega una sección.
- `docs/sitios/README.md`: cómo funcionan los sitios públicos. El plan está en `docs/35-plan-sitios.md`.
- `data/legacy/report.md`: inventario del sitio anterior.

El resto de `docs/` (v0.5) es referencia preliminar. Una propuesta no es una aprobación.

## Estructura
| Ruta | Contenido | Puerto |
|---|---|---|
| `apps/web` | Sitio institucional, Astro + React | 4321 |
| `apps/design` | Sitio Design, Astro + React | 4322 |
| `apps/admin` | Panel, TanStack Start | 4323 |
| `apps/api` | API REST, Hono | 4324 |
| `packages/config` | Validación de variables de entorno con Zod y límite de pedidos por visitante | |
| `packages/db` | Tablas Drizzle, migraciones y conexión a PostgreSQL | 5440 |
| `packages/logger` | Logs JSON con ocultamiento de datos sensibles | |
| `packages/media` | Único punto de entrada de imágenes | |
| `packages/testing` | Bloqueo de red externa en pruebas | |
| `packages/schemas` | Enums, schemas Zod, tipos y permisos compartidos | |
| `scripts/guards` | Controles de aislamiento de proveedores | |
| `scripts/legacy-catalog` | Extracción manual del sitio anterior y carga de prueba | |
| `e2e` | Pruebas Playwright | |

Stack aprobado y todavía sin incorporar: Cloudinary (multimedia pública), R2 (backups), Brevo (correo transaccional) y Sentry. Se despliega con Docker en Coolify.

## Comandos
Requiere Node 22 y Docker. La versión de pnpm está fijada en `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm db:start            # PostgreSQL local
pnpm db:migrate          # migraciones pendientes
pnpm db:seed             # datos ficticios, solo local
pnpm admin:create        # primer administrador del panel
pnpm legacy:load         # datos del sitio anterior y usuarios de prueba, solo local o staging
pnpm dev                 # las cuatro apps
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration    # requiere la base
pnpm build
pnpm guards && pnpm guard:build
pnpm test:e2e            # requiere la base y el navegador de Playwright
```

Antes de dar una tarea por terminada tienen que pasar lint, typecheck, test, build y guards. Turbo guarda resultados: ante la duda, `pnpm exec turbo run typecheck test build --force`.

Las variables locales son opcionales: copiar el `.env.example` de la app como `.env`. Solo `pnpm dev` carga ese archivo. Toda variable nueva se agrega al ejemplo y a su validación en `packages/config`.

## Convenciones
- Código, nombres y comentarios en inglés. Interfaz y documentación en español.
- TypeScript estricto, sin `any`. `import type` para tipos.
- Named exports, salvo que el framework exija default.
- Funciones que reciben y devuelven objetos. JSDoc en lo exportado. Máximo 500 líneas por archivo.
- Zod en toda entrada externa. Errores explícitos.
- Componentes `PascalCase`, utilidades `kebab-case`, sufijos `.schema.ts` y `.service.ts`.
- No crear paquetes sin un consumidor real.
- Consultar la documentación oficial antes de agregar o actualizar dependencias y fijar versiones exactas.
- Detalle en `docs/27-convenciones-hospeda-verificadas.md`. Hospeda es referencia de estilo, no de dominio.

## Pruebas
- Integración y recorridos críticos. No hay porcentaje de cobertura exigido.
- Todo bug se corrige con una prueba de regresión.
- Sin `.only` ni `.skip` en el código commiteado. Lint los rechaza.
- Estructura Arrange, Act, Assert. Fixtures locales y dobles de los proveedores.

## Reglas que no se negocian
- **Datos:** no inventar información comercial. Un valor desconocido es `null`. No fusionar productos ni cruzar variantes sin validación del cliente.
- **Proveedores:** CI, builds y pruebas no llaman a Cloudinary, R2, Brevo, Sentry ni al sitio anterior, y no usan credenciales reales. La extracción es manual.
- **Pedidos:** no hay pago en línea. El pedido se guarda en el panel, avisa por correo y lo sigue un vendedor. El precio de referencia lo calcula el servidor.
- **URLs:** sin `.html` y siempre con barra final. No eliminar ni redirigir una URL duplicada sin revisar antes Search Console.
- **Privacidad:** no registrar datos personales ni tokens. Ningún secreto en archivos versionados.
- **Correo:** no tocar MX, SPF, DKIM, DMARC ni los hosts de correo.
- **Producción:** no modificar producción, DNS ni cuentas, ni contratar servicios, sin autorización explícita.

## Límites de la fase actual
El backend sigue `docs/33-plan-backend.md`, aprobado: esquema, permisos y API. El panel sigue `docs/34-plan-panel.md`, también aprobado. Los sitios siguen `docs/35-plan-sitios.md`, propuesto: cada etapa se aprueba antes de empezarla. Requieren aprobación previa el staging y todo cambio de esos planes. Detenerse en los gates G0 a G5 de `docs/31`. Si una contradicción afecta el alcance o los datos, registrarla y pedir una decisión.

## Git
- Conventional Commits, atómicos y sin líneas de atribución a herramientas o asistentes.
- Una instalación limpia activa los hooks de `.githooks`. En una copia ya instalada, ejecutar una vez `pnpm run prepare`. Controlan lint y credenciales al commitear, y el formato del mensaje. No saltearlos con `--no-verify`.
- Trabajar en una rama por tarea, con PR hacia `main`.
- Antes de commitear un cambio de código no trivial, revisión independiente del diff.
- Un PR sin checks no está en verde: significa que el CI no corrió. No mergear en ese estado sin autorización.
- Agregar archivos de forma explícita, sin `git add .` ni `git add -A`.
- Push y merge solo con autorización. No hacer push mientras el repositorio remoto sea público.

## Al terminar una tarea
Actualizar `docs/progreso.md` con tarea, evidencia, comandos, resultados reales, decisiones y bloqueos. No declarar pruebas que no se ejecutaron.
