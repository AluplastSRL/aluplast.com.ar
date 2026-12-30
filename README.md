# Aluplast — paquete de arranque

Documentación v0.5 conservada y suplemento de arranque v0.6. Extraer en raíz del repositorio privado. Leer CLAUDE.md y docs/31-arranque-y-decisiones.md. Abrir Claude Code y pegar prompts/00-maestro.md. Los prompts 01 y 02 son instrucciones específicas, 03 es formato de reporte. No contiene código de aplicación ni credenciales. La fase inicial no autoriza despliegues.


## Inicio rápido del código

Requiere Node 22, pnpm 11.29.1 y Docker.

```sh
pnpm install --frozen-lockfile
pnpm db:start
pnpm dev
```

Apps: web 4321, design 4322, admin 4323, api 4324. Detalle, comandos y pendientes en `docs/bootstrap.md`.
