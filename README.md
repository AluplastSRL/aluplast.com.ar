# Aluplast

Monorepo de los sitios institucional y Design de Aluplast, con administración y API compartidas. Está en fase inicial, sin despliegues.

Reglas y estructura en [AGENTS.md](AGENTS.md). Documentación en [docs/README.md](docs/README.md) y estado en [docs/progreso.md](docs/progreso.md).

## Inicio rápido del código

Requiere Node 22, pnpm 11.29.1 y Docker.

```sh
pnpm install --frozen-lockfile
pnpm db:start
pnpm dev
```

Apps: web 4321, design 4322, admin 4323, api 4324. Detalle, comandos y pendientes en `docs/bootstrap.md`.
