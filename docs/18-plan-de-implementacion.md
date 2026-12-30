# Plan de implementación
1. Inventario completo y decisiones catálogo: entregar CSV y matriz de atributos, validar con Leo. Bloquea esquema definitivo.
2. Bootstrap monorepo, CI, Docker y staging aislado: lint/types/tests/build verdes; no tocar producción.
3. Diseño: wireframes, tokens, componentes y validación visual.
4. DB/API/auth: migraciones, permisos y contratos, tests integración.
5. Admin catálogo y contenido: CRUD, preview, auditoría y publicación.
6. Sitios públicos: navegación, fichas, filtros, galerías y SEO.
7. Comercial: carrito, solicitudes, compra, comprobante, email y exportaciones; pruebas sandbox.
8. Integraciones Google/Meta: validar permisos, implementar caché/fallback y selección manual si procede.
9. Migración, QA, backups y restauración, revisión cliente.
10. Corte aprobado, smoke producción, rollback disponible, retirar staging tras aceptación.
Cada etapa requiere criterios verificables, PR y registro de decisiones. Claude implementa todo, no avanzar sobre bloqueos sin documentarlos.
