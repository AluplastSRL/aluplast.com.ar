# Plan de implementación

> Plan inicial. Están hechos el punto 4 y el 5, sin el botón de vista previa; el 1, sin la validación del cliente; el 2, sin el staging; y del 7, la recepción, el seguimiento y las exportaciones. Lo que sigue está en [pendientes.md](pendientes.md).

1. Inventario completo y decisiones catálogo: entregar CSV y matriz de atributos, validar con Leo. Bloquea esquema definitivo.
2. Bootstrap monorepo, CI, Docker y staging aislado: lint/types/tests/build verdes; no tocar producción.
3. Diseño: wireframes, tokens, componentes y validación visual.
4. DB/API/auth: migraciones, permisos y contratos, tests integración.
5. Admin catálogo y contenido: CRUD, preview, auditoría y publicación.
6. Sitios públicos: navegación, fichas, filtros, galerías y SEO.
7. Comercial: pedido, solicitudes, email y exportaciones.
8. Integraciones Google/Meta: validar permisos, implementar caché/fallback y selección manual si procede.
9. Migración, QA, backups y restauración, revisión cliente.
10. Corte aprobado, smoke producción, rollback disponible, retirar staging tras aceptación.
Cada etapa requiere criterios verificables, PR y registro de decisiones. Claude implementa todo, no avanzar sobre bloqueos sin documentarlos.
