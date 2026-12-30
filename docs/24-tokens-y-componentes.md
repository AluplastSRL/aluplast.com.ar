# Tokens y componentes — propuesta para validación
Tabla anterior a la propuesta visual: la paleta vigente en revisión está en `docs/progreso.md`. No son colores oficiales. Validar logo y activos antes de aprobar. No copiar las referencias visuales.

| Token | Institucional | Design |
|---|---|---|
| background | #FFFFFF | #F7F5F1 |
| surface | #F2F4F5 | #FFFFFF |
| text | #20262B | #242321 |
| muted | #52606A | #625D55 |
| primary | #263E50 | #40382F |
| on-primary | #FFFFFF | #FFFFFF |
| border | #CBD2D6 | #D8D2C8 |

Tipografías candidatas: Manrope para titulares institucionales, DM Sans para interfaz compartida, Libre Baskerville para titulares editoriales Design. Validar licencia, archivos, pesos y legibilidad; alojar localmente. No imponer serif a controles.

Escala de espaciado: 4, 8, 12, 16, 24, 32, 48, 64, 96 px. Texto base 16 px; auxiliar 14 px; títulos fluidos con clamp. Contenedor máximo 1440 px, márgenes 16/24/48 px; grid 4/8/12 columnas; breakpoints candidatos 640/768/1024/1280 px. Radios 0/4/8/16; sombras discretas. Movimiento 150–300 ms en controles, hasta 600 ms en entradas no esenciales; respetar reduced motion. No animar layout ni bloquear navegación.

## Componentes
- Button, Link, Input, Select, Checkbox, Radio, Dialog, Drawer, Tabs, Accordion, Tooltip, Toast: estados default, hover, focus-visible, disabled, loading, error; Radix cuando corresponda.
- Header, Footer, Breadcrumb, SectionHeading, Hero, MediaGallery, VideoPlayer, ProductCard, FilterPanel, Pagination, EmptyState, ErrorState, Skeleton.
- ProductConfigurator, Swatch, ModelSelector, MeasurementInput, SpecificationTable, Price, QuantityInput, RequestSummary, RequestSteps.
- AdminTable, FormSection, StatusBadge, AuditTimeline, MediaField, DocumentField, ConfirmDialog.

## Reglas de aceptación
Teclado completo, foco visible, contraste WCAG AA comprobado, etiquetas accesibles, estados no dependientes solo del color, responsive 320–1440 px, sin scroll horizontal salvo tablas técnicas con contenedor accesible. Galería con alt y dimensiones, video sin autoplay con audio, fallback y poster. Probar ambos temas con los mismos componentes. No dar por validada la paleta hasta medir contraste en todos los estados.
