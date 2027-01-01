# Registro vigente de arranque — 29/12/2026

## Sitios públicos, 01/01/2027
- El responsable pidió construirlos a partir de la cuarta versión de los bocetos, que queda como dirección visual. Cumple la parte visual de G3.
- Se empezó por el inicio institucional. Etapas y decisiones abiertas en `docs/35-plan-sitios.md`, propuesto.

## Decisiones del backend, 31/12/2026
Detalle en `docs/33-plan-backend.md`, aprobado: cubre el esquema, los permisos y la API que G3 pedía. El diseño visual de G3 se resolvió el 01/01/2027.
- Un producto se carga una vez y se publica en uno o en los dos sitios.
- El pedido pasa por nuevo, en seguimiento y cerrado, con vendedor asignado, resultado, notas e historial. Reemplaza «marcar atendido».
- Los cambios sobre contenido publicado salen al guardar. Un usuario de contenidos puede archivar y enviar a la papelera; restaurar y borrar definitivamente es solo de administradores.
- Novedades: noticias propias y publicaciones de redes, a mano hasta tener acceso a Meta.
- Se incorporan `better-auth`, `drizzle-kit` y `@hono/zod-openapi`.

## Decisiones del panel, 31/12/2026
Detalle en `docs/34-plan-panel.md`, aprobado y terminado.
- Editor visual para los textos largos, que se guardan como Markdown.
- Aspecto propio y neutro del panel, a pulir más adelante, con variables de estilo y componentes compartidos.
- Exportación de pedidos en CSV y también en PDF, con PDFKit.
- La API limita las solicitudes por dirección y por usuario, y comprime sus respuestas. Detalle en `docs/backend/api.md`.

## Cambios aprobados el 30/12/2026
Prevalecen sobre lo que sigue. Origen y detalle en `docs/32-pedido-cliente-2026-12-30.md`.
- **Sin pago en línea.** Los dos sitios tienen un pedido que funciona como carrito: se agregan productos con sus opciones y cantidades. Al enviarlo se guarda en el panel y se avisa por correo; un vendedor lo toma y lo sigue. Quedan fuera de alcance Mercado Pago, transferencia, datos bancarios y comprobantes.
- **Precios:** solo los sillones de Design muestran precio, y cambia según el color. El servidor guarda en el pedido el precio vigente, como referencia para el vendedor.
- **URLs:** ninguna termina en `.html` y todas llevan barra final. Se hacen las redirecciones 301 que hagan falta.
- **URLs duplicadas:** no se elimina ni se elige la definitiva sin revisar antes en Search Console cómo está indexada cada una.
- **Color:** paleta institucional blanca, negra y gris, con rojo en los botones y azul en acentos. El azul marino se mantiene en pequeña medida.
- **Contenido:** proyectos sin categorías con «ver más», Servicios como sección propia, preguntas frecuentes, reseñas de Google y datos de trayectoria.

## Aprobado al arrancar, 29/12/2026
Vale salvo donde lo cambian las secciones de arriba. Lo reemplazado está tachado.
- VPS Vultr dedicado 4 vCPU/8 GB; Coolify instalado; Docker desde Git. Local, staging aislado y producción vieja intacta hasta aprobación. Retirar staging tras aceptación.
- Stack indicado en AGENTS.md; español único; código inglés. Roles admin (todo), user (contenido), comercial (solicitudes); alta por admin, borrador/publicado/archivado, preview, auditoría, publicación directa, sin 2FA ni biblioteca multimedia central visible.
- Catálogo institucional sin precios; Design con precios ~~en general~~ solo en sillones, líneas NET/SOFT, renders entregados por combinación, videos; colores globales con disponibilidad por producto. Combinaciones inválidas no comprables pero consultables. Carrito múltiple, datos personales/empresa, copia al cliente, aviso por email y panel, ~~marcar atendido~~ seguimiento por un vendedor, CSV/PDF, WhatsApp por sucursal y mensajes prearmados.
- ~~Design: transferencia o Mercado Pago, comprobante y validación manual.~~ Reemplazado el 30/12/2026: pedido sin pago.
- Cloudinary para imágenes/renders/videos optimizados al entregar; R2 para backups; Brevo; Sentry. Cuentas del cliente. No consumo de proveedores en CI.
- Contenido estructurado editable según propuesta aceptada: productos, categorías, líneas, medios, precios, proyectos, noticias, sucursales, asociados, contactos, destacados, hero, textos y SEO; sin page builder. ~~Servicios dentro de Nosotros~~ Servicios como sección propia; asociados sin ficha propia; sucursales con ficha; ~~categorías de noticias/proyectos~~ proyectos sin categorías; Google Business y Meta ambas redes, selección manual y automática sujeto a permisos.

## Propuestas no cerradas
El esquema relacional con JSONB, la bandeja de correos pendientes (outbox) y la falta de stock, cupones, facturación y logística ya se resolvieron con `docs/33`. Lo demás sigue abierto.

Organización GitHub del cliente; dos apps Astro con paquetes compartidos; esquema híbrido relacional/JSONB; restricciones declarativas; sin stock, cupones, facturación o logística integrada; precio promocional; caché SSR; token de reanudación; outbox; objetivos RPO/RTO; paletas y tipografías. Wireframes son preliminares, no mockups aprobados.

## Pendientes y gates
G0: auditoría de documentos, conflictos, permisos y repositorio; no bloquear extracción por dudas de diseño. G1: inventario completo o excepciones explícitas, matriz de variantes y precios, fuentes y revisión humana; antes de congelar esquema de catálogo. G2: bootstrap local reproducible, lint/typecheck/build/tests verdes sin servicios reales; antes de staging. G3: aprobación visual, esquema/API y reglas comerciales; antes de implementar catálogo y pedido. G4: credenciales sandbox, QA, restauración y aceptación; antes de producción. G5: autorización explícita de corte y rollback, correo intacto.

G2 está cumplido en local y en el CI de GitHub. De G3 está hecho el esquema y la API; la dirección visual se tomó el 01/01/2027.

La lista actual de lo que falta y de quién depende está en `docs/pendientes.md`. La siguiente es la del arranque.

Faltan: titularidad repo, dominios, disco/SO, activos marca, renders, precios/moneda/impuestos/vigencia, destinatarios, sucursales y perfiles Google/Meta, política de retención de datos, capacidad y cuotas de proveedores. Inventario previo 85/101 nominal, no verificado exhaustivamente; no usar como total garantizado. Convenciones Hospeda verificadas parcialmente, scripts internos de Cloudinary pendientes de lectura. Wireframes gráficos existentes (v0.5), alta fidelidad pendiente.
