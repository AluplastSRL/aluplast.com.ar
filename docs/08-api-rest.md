# API REST (contrato preliminar)

> Contrato preliminar, reemplazado: esas rutas no existen con esos nombres. Vale [backend/api.md](backend/api.md).

Prefijo /api/v1. GET /catalogs, /categories, /lines, /products, /products/:slug, /branches, /projects, /news. POST /requests. Rutas /admin para CRUD, publicación, auditoría, solicitudes, exportaciones y usuarios. Validar Zod en frontera, OpenAPI y cliente tipado. Paginación y filtros con allowlist. Errores consistentes con código y mensaje español en UI. Autorización por recurso, rate limit en endpoints públicos, idempotencia en operaciones comerciales. No exponer datos personales en API pública. Especificar contratos detallados al cerrar modelo.
