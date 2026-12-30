# Contratos comerciales v0.2 (propuesta)

## API pública
Todos los endpoints bajo /api/v1. Validar con Zod y publicar OpenAPI. IDs opacos; dinero en centavos ARS (moneda pendiente de confirmación). Nunca aceptar el precio del cliente como autoridad.

| Método y ruta | Entrada | Salida |
|---|---|---|
| GET /catalogs/:catalog/products | category, line, q, filtros permitidos, page, pageSize, sort | items, total, page, facets |
| GET /catalogs/:catalog/products/:slug | slug | producto publicado, modelos, opciones, variantes, galería, reglas |
| POST /quotes | customer, items, message, idempotencyKey | reference, receivedAt |
| POST /orders | customer, items, idempotencyKey | reference, total, resumeToken, receiptStatus |
| POST /orders/:reference/payment-attempts | method, idempotencyKey | instrucciones bancarias o checkoutUrl |
| POST /orders/:reference/receipts | archivo multipart | receiptStatus, receivedAt |
| GET /orders/:reference | token de acceso | resumen limitado, estado del comprobante |

Las operaciones sobre pedidos requieren token de reanudación o sesión vinculada; no basta la referencia. Guardar hash del token y definir expiración. No registrar tokens en logs. El retorno de MP no acredita pago. Validar API Orders vigente antes de implementar; la documentación oficial recomienda Orders para nuevas integraciones: https://www.mercadopago.com.ar/developers/es/reference/online-payments/checkout-pro-orders/overview

## Datos y reglas
- customer: name, email, phone, locality, customerType, companyName?, taxId?, projectAddress?, message?. Requeridos empresariales por confirmar.
- items: productId, modelId?, variantId?, quantity, configuration, notes?. Cantidad entera positiva. Validar pertenencia y publicación.
- Compra solo Design y variantes comprables; presupuesto admite combinaciones especiales claramente identificadas. Recalcular total en servidor; si cambió, pedir confirmación antes de crear pedido.
- Persistir snapshot inmutable de nombres, opciones, cantidades y precios. No modificar por cambios posteriores de catálogo.
- Idempotencia por operación y clave, con hash de payload; mismo contenido devuelve resultado previo, distinto contenido devuelve conflicto.
- Estados separados: receiptStatus pending/received; attentionStatus pending/attended. No declarar pago validado por comprobante. Validación comercial externa manual.
- Avisar a comercial y enviar copia al cliente tras solicitud o recepción de comprobante; reintentos de email sin duplicar pedidos. Propuesta: outbox persistente.
- Comprobantes privados R2; validar tamaño, tipo real y extensión, nombres aleatorios, acceso temporal autorizado. Límites y retención pendientes.
- Errores: 400 validación, 401 autenticación, 403 permisos, 404 recurso no accesible, 409 precio cambiado/conflicto, 429 límite, 503 dependencia temporal. Códigos estables en inglés, mensajes UI español.

## Admin
GET /admin/requests con filtros por tipo, fecha y atención; GET /admin/requests/:id; PATCH /admin/requests/:id/attention; GET /admin/requests/export?format=csv|pdf; GET /admin/requests/:id/receipts/:receiptId/download. Admin y comercial autorizados; auditoría de atención y descargas. CSV UTF-8 con protección contra fórmulas; PDF con referencia y snapshot. No exponer comprobantes en exportaciones.
