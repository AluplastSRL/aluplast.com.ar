# Progreso

## 30/12/2026: fase inicial (F00-01, F00-02, F00-04, F01-01, F01-02)

Commits locales autorizados el 30/12/2026, sin push ni despliegue. Documentación en `main`; `chore/monorepo-bootstrap` parte de `main` y `feat/legacy-catalog-extraction` parte de la anterior.

### Estado

| Bloque | Estado | Evidencia |
|---|---|---|
| Auditoría (G0) | Terminado | `docs/auditoria-arranque.md` |
| Extracción (F00-01, F00-02) | Terminado, pendiente de revisión humana | `data/legacy/`, `scripts/legacy-catalog/` |
| Convenciones de Hospeda (F00-04) | Terminado | `docs/bootstrap.md`, commit `f7c1f112c079` |
| Bootstrap, CI y Docker (F01-01, F01-02) | Parcial: faltan los `.env.example` y ejecutar el CI en GitHub | `docs/bootstrap.md` |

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

Pruebas unitarias: 62 (36 de extracción y 26 del resto).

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
- **`.env.example` por app**: la política local bloquea escribir archivos de entorno. Los nombres y valores están en `docs/bootstrap.md`.
- **D01**: el repositorio remoto es público. No hacer push hasta resolverlo.
- **D02**: staging compartiría el VPS con el sitio en producción.
- **D07**: resuelta, commits y ramas locales autorizados.
- **D03 a D06**: precios, fichas duplicadas, combinaciones de Design y borradores, a definir con el cliente.

### Consumo externo
Lecturas públicas de `aluplast.com.ar` (dos conexiones, 400 ms entre inicios), registro de npm, imágenes base de Docker y el navegador de Playwright. Ninguna llamada a Cloudinary, R2, Brevo, Mercado Pago ni Sentry.

### Gates
- **G0**: listo para revisión.
- **G1**: datos entregados, falta la validación humana.
- **G2**: verificado en local; falta completar los `.env.example` y una ejecución real del CI.

Siguiente tarea autorizada: ninguna hasta la revisión. F00-03 (equivalencias y variantes) necesita al cliente.
