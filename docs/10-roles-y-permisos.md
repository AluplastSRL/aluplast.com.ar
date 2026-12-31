# Roles

> Resumen inicial. La matriz vigente está en [33-plan-backend.md](33-plan-backend.md), sección 5, y en `packages/schemas/src/access/permissions.ts`.

admin: acceso completo, usuarios, integraciones. user: contenido, catálogo, multimedia y precios. comercial: pedidos, detalle, tomar, seguir, cerrar y exportar. Denegar por defecto; verificar permisos en backend y reflejar en UI. No se definieron restricciones por sucursal. Auditar cambios de permisos y configuración sensible.
