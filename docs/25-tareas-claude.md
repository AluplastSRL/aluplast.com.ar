# Backlog ejecutable — propuesta v0.3

> Backlog inicial, para ubicar los códigos F00 a F14. El avance real está en [progreso.md](progreso.md) y lo que falta en [pendientes.md](pendientes.md).

Cada tarea requiere PR, documentación actualizada, evidencia de pruebas y registro de decisiones. No tocar producción. Las tareas bloqueadas no se implementan con datos inventados.

| ID | Tarea | Depende de | Criterio de aceptación |
|---|---|---|---|
| F00-01 | Inventariar URLs y paginación | — | Listados completos, URLs únicas, discrepancias documentadas |
| F00-02 | Extraer fichas y recursos | F00-01 | Cada publicación con fuente, atributos, modelos, medios y estado de revisión |
| F00-03 | Validar equivalencias y variantes | F00-02 | Matriz aprobada, sin fusiones ambiguas |
| F00-04 | Verificar convenciones Hospeda | — | Referencias a archivos reales del repo, reglas copiadas solo si aplican |
| F01-01 | Bootstrap pnpm/Turbo | F00-04 | Apps web, design, admin, api; paquetes compartidos; lockfile y scripts reproducibles |
| F01-02 | CI y Docker | F01-01 | Lint, tipos, integración, build; sin credenciales reales ni llamadas multimedia |
| F01-03 | Staging Coolify | F01-02 | HTTPS, acceso protegido, DB aislada, noindex, sin cambios DNS de correo |
| F02-01 | Schemas y migraciones | F00-03,F01-01 | Constraints, relaciones y seeds ficticios; migración reproducible |
| F03-01 | Better Auth y RBAC | F02-01 | Alta por invitación, recuperación, sesiones seguras; 403 por rol probado |
| F03-02 | API catálogo | F02-01 | Filtros, paginación, detalle, OpenAPI y validación |
| F04-01 | Validar marca y wireframes | — | Aprobación de ambos temas y recorridos móvil/escritorio |
| F04-02 | Tokens y UI compartida | F04-01,F01-01 | Componentes accesibles y estados documentados |
| F05-01 | CRUD catálogo | F03-01,F03-02,F04-02 | Edición de categorías, líneas, modelos, variantes, preview y auditoría |
| F05-02 | Multimedia Cloudinary | F05-01 | Subida firmada, alt, presets, reemplazo seguro, mocks CI |
| F06-01 | Importación repetible | F00-03,F05-02 | Dry-run, reporte de errores, deduplicación y rollback |
| F07-01 | Web institucional | F04-02,F03-02 | Inicio, listados, filtros, fichas, contacto, responsive |
| F08-01 | Design y configurador | F04-02,F03-02 | Galería por variante, precio, combinaciones inválidas solo consulta |
| F09-01 | Pedido de presupuesto | F07-01,F08-01 | Varios productos, medidas, cantidades, snapshot, precio de sillones calculado en servidor, referencia, confirmación |
| F09-02 | Comercial y Brevo | F09-01,F03-01 | Aviso y copia, reintentos, atención, CSV/PDF con permisos |
| F11-01 | Contenido y sucursales | F05-01,F07-01 | Noticias, proyectos, asociados, datos y CTA editables según permisos |
| F11-02 | Google/Meta | F11-01 | Permisos verificados, caché, fallback manual, sin scraping no autorizado |
| F12-01 | SEO y rendimiento | F06-01,F07-01,F08-01,F12-02 | Mapa redirects, canonical, sitemap, metadata, URLs sin .html y con barra final, pruebas accesibilidad |
| F12-02 | URLs duplicadas en Search Console | — | Indexación, clics y canónica de cada duplicada; URL definitiva y 301 propuestos. Bloqueada: falta acceso |
| F13-01 | QA y restauración | F09-02,F11-02,F12-01 | Happy/error paths, prueba restore, aprobación staging |
| F14-01 | Corte producción | F13-01 | Backup, aprobación explícita, smoke, correo intacto, rollback ensayado |

## Detalle de ejecución
- F00: no inferir dimensiones, precios o disponibilidad. Registrar fuentes y revisión humana; mantener URLs originales.
- F01: variables de entorno validadas, imágenes Docker reproducibles, secretos fuera del repo. Staging y prod separados.
- F02–F05: probar constraints, permisos y transiciones; no generar combinaciones cartesianas. El backend decide qué se publica.
- F09: probar manipulación de precio, reintentos sin duplicar y acceso a pedido ajeno. F10 (pagos y comprobantes) se retiró del alcance el 30/12/2026.
- F12–F14: comparar URLs viejas/nuevas, preservar MX/SPF/DKIM/DMARC, verificar recepción y envío corporativo antes/después, documentar restauración y responsables.

## Definición de terminado
Código revisado, tipos y lint verdes, pruebas relevantes verdes, sin secretos ni servicios reales en CI, documentación y criterios actualizados. Los bloqueos requieren resolución explícita; no se cierran por omisión.
