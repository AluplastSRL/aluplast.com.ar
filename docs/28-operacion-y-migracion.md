# Operación y migración — propuesta v0.4
## Inventario reproducible (F00)
1. Obtener sitemap, enlaces de navegación y todas las páginas de cada categoría; inspeccionar paginación y peticiones públicas del navegador si los enlaces no aparecen en HTML. Respetar límites y permisos; no evadir autenticación.
2. Guardar HTML original, URL, fecha y hash; extraer texto, modelos, tablas, enlaces de imágenes, PDF y video sin descargar masivamente ni subir a Cloudinary en CI.
3. Manifest JSONL: sourceUrl, category, title, rawFields, mediaUrls, documentUrls, extractedAt, status, issues. Un registro por URL canónica; conservar alias. Reportar diferencias entre contador del sitio y URLs únicas.
4. Normalizar a un segundo manifest; conservar unidades originales y conversiones explícitas; desconocido es null, no cero. No fusionar variantes sin revisión. Verificar permisos de reutilización de recursos del cliente.
5. Importador dry-run por defecto, upsert por sourceUrl estable, transacción por entidad, reporte de cambios, reintento seguro. Subida multimedia fuera de CI con deduplicación por hash y aprobación de presupuesto. Publicación solo tras revisión.
6. Gate: todas las URLs contabilizadas o excepción aprobada; mapa 301 sin cadenas, pruebas de enlaces y revisión de datos. Inventario actual sigue incompleto.

## Publicación y caché
Propuesta: Astro SSR para catálogo dinámico y páginas que requieren cambios inmediatos; prerender solo contenido estable que no dependa de edición. Cachear GET públicos con TTL corto y purga tras publicar; no cachear admin, pedidos ni comprobantes. Invalidar detalle, listados, sitemap y ambos catálogos afectados. Borradores y archivados nunca visibles públicamente; preview autenticado y noindex. Si falla purga, reintentar y registrar; TTL limita obsolescencia. Precio siempre se valida en servidor.

## Pedidos y comprobantes
Referencia pública no autoriza acceso. Token aleatorio de alta entropía, hash persistido, expiración y revocación; preferir cookie HttpOnly segura en retorno, evitar token en query/logs. Reanudación por enlace de un solo uso enviado al email si se pierde sesión (propuesta). Rate limit, CSRF cuando se usan cookies, control de origen y no-store. Idempotencia con constraint único y hash de payload; persistir antes de llamar al proveedor; reconciliar resultado ambiguo antes de repetir. No guardar tarjetas. Retorno de MP no confirma pago. Comprobante con límite propuesto 10 MB, PDF/JPEG/PNG, validar firma de archivo, almacenar privado y servir como descarga autorizada; cuarentena/escaneo según evaluación. No adjuntar a email. Separar atención y recepción; validar pago manualmente fuera del sistema.

## Correo e integraciones
Outbox transaccional con clave única por evento/destinatario, reintentos acotados y estado visible al admin; no enviar datos sensibles a logs. Brevo con dominio remitente verificado, preferir subdominio dedicado si compatible; no reemplazar SPF ni MX. Google/Meta: verificar permisos oficiales y cuentas del cliente, cachear respuestas, fallback manual; no prometer reseñas completas ni feed automático hasta validar acceso. Sentry sin PII, tokens ni comprobantes.

## Corte y recuperación
Exportar DNS y verificar MX, SPF, DKIM, DMARC y host de correo (incluido si apunta al mismo IP). Inventariar servicios del VPS y espacio antes de desplegar. Backups PostgreSQL cifrados en R2 separado, restauración ensayada; inventario y respaldo de originales Cloudinary fuera de CI. Propuesta RPO 24 h/RTO 4 h, confirmar retención y capacidad. Mantener sitio viejo y sus datos hasta aprobación y ventana de rollback. Smoke de web, admin, presupuesto, compra sandbox y correo antes/después; no revertir base nueva sobre pedidos recibidos sin conciliación. Retirar staging solo tras aceptación; conservar configuración reproducible.
