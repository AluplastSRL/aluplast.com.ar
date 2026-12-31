# Arquitectura

> Propuesta inicial. Los paquetes y apps que existen están en [AGENTS.md](../AGENTS.md) y sus dependencias en [bootstrap.md](bootstrap.md).

Monorepo pnpm/Turborepo: apps/web, apps/design (Astro + React), apps/admin (TanStack Start), apps/api (Hono); packages/db, schemas, api-client, ui, config, email, media. Tailwind, Radix, React Hook Form, Zod, Drizzle, PostgreSQL, Better Auth. API REST compartida; SSR/SSG según contenido, estrategia de actualización a validar para publicación inmediata. Cloudinary para multimedia pública, R2 para backups, Brevo para correo transaccional. Evitar dependencias innecesarias. Propuesta: repo privado en organización del cliente con acceso del desarrollador; confirmar titularidad y permisos antes de crear.
