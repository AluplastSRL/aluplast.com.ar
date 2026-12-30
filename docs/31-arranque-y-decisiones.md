# Registro vigente de arranque — 29/12/2026

## Aprobado
- VPS Vultr dedicado 4 vCPU/8 GB; Coolify instalado; Docker desde Git. Local, staging aislado y producción vieja intacta hasta aprobación. Retirar staging tras aceptación.
- Stack indicado en CLAUDE.md; español único; código inglés. Roles admin (todo), user (contenido), comercial (solicitudes); alta por admin, borrador/publicado/archivado, preview, auditoría, publicación directa, sin 2FA ni biblioteca multimedia central visible.
- Catálogo institucional sin precios; Design con precios, líneas NET/SOFT, renders entregados por combinación, videos; colores globales con disponibilidad por producto. Combinaciones inválidas no comprables pero consultables. Carrito múltiple, datos personales/empresa, copia al cliente, aviso por email y panel, marcar atendido, CSV/PDF, WhatsApp por sucursal y mensajes prearmados.
- Design: transferencia o Mercado Pago con monto calculado por servidor; retorno al flujo y envío de comprobante; validación de pago y entrega manuales. El usuario modifica el contrato por ampliación de alcance. No confundir recepción con pago acreditado.
- Cloudinary para imágenes/renders/videos optimizados al entregar; R2 para comprobantes y backups; Brevo; Sentry. Cuentas del cliente. No consumo de proveedores en CI.
- Contenido estructurado editable según propuesta aceptada: productos, categorías, líneas, medios, precios, proyectos, noticias, sucursales, asociados, contactos, destacados, hero, textos y SEO; sin page builder. Servicios dentro de Nosotros; asociados sin ficha propia; sucursales con ficha; categorías de noticias/proyectos; Google Business y Meta ambas redes, selección manual y automática sujeto a permisos.

## Propuestas no cerradas
Organización GitHub del cliente; dos apps Astro con paquetes compartidos; esquema híbrido relacional/JSONB; restricciones declarativas; sin stock, cupones, facturación o logística integrada; precio promocional; caché SSR; token de reanudación; outbox; objetivos RPO/RTO; paletas y tipografías. Validar API vigente de Mercado Pago (no asumir Orders ni Preferences sin verificar producto y país). Wireframes son preliminares, no mockups aprobados.

## Pendientes y gates
G0: auditoría de documentos, conflictos, permisos y repositorio; no bloquear extracción por dudas de diseño. G1: inventario completo o excepciones explícitas, matriz de variantes y precios, fuentes y revisión humana; antes de congelar esquema de catálogo. G2: bootstrap local reproducible, lint/typecheck/build/tests verdes sin servicios reales; antes de staging. G3: aprobación visual, esquema/API y reglas comerciales; antes de implementar catálogo y checkout. G4: credenciales sandbox, QA, restauración y aceptación; antes de producción. G5: autorización explícita de corte y rollback, correo intacto.

Faltan: titularidad repo, dominios, disco/SO, activos marca, renders, precios/moneda/impuestos/vigencia, datos bancarios, destinatarios, sucursales y perfiles Google/Meta, políticas de comprobantes/retención, capacidad y cuotas de proveedores. Inventario previo 85/101 nominal, no verificado exhaustivamente; no usar como total garantizado. Convenciones Hospeda verificadas parcialmente, scripts internos de Cloudinary pendientes de lectura. Wireframes gráficos existentes (v0.5), alta fidelidad pendiente.
