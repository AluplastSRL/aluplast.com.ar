# Contratos comerciales v0.2 (propuesta)

> Propuesta anterior al backend: esas rutas no existen con esos nombres. Valen [backend/api.md](backend/api.md) y [backend/pedidos.md](backend/pedidos.md).

## API pública
Todos los endpoints bajo /api/v1. Validar con Zod y publicar OpenAPI. IDs opacos; dinero en centavos ARS (moneda pendiente de confirmación). Nunca aceptar el precio del cliente como autoridad.

| Método y ruta | Entrada | Salida |
|---|---|---|
| GET /catalogs/:catalog/products | category, line, q, filtros permitidos, page, pageSize, sort | items, total, page, facets |
| GET /catalogs/:catalog/products/:slug | slug | producto publicado, modelos, opciones, variantes, galería, reglas |
| POST /requests | customer, items, message, idempotencyKey | reference, receivedAt |

No hay endpoints de pago ni de comprobantes: el pedido termina en el envío y lo sigue un vendedor. La referencia no da acceso público al pedido.

## Datos y reglas
- customer: name, email, phone, locality, customerType, companyName?, taxId?, projectAddress?, message?. Requeridos empresariales por confirmar.
- items: productId, modelId?, variantId?, quantity, configuration, notes?. Cantidad entera positiva. Validar pertenencia y publicación.
- Pedido en ambos catálogos; admite combinaciones especiales claramente identificadas. En sillones, el servidor calcula el precio de referencia y nunca acepta el del navegador.
- Persistir snapshot inmutable de nombres, opciones, cantidades y precios. No modificar por cambios posteriores de catálogo.
- Idempotencia por operación y clave, con hash de payload; mismo contenido devuelve resultado previo, distinto contenido devuelve conflicto.
- Estados del pedido: nuevo, en seguimiento y cerrado, con vendedor asignado y resultado (`docs/33`).
- Avisar a ventas y enviar copia al cliente tras el pedido; reintentos de email sin duplicar pedidos. Propuesta: outbox persistente.
- Errores: 400 validación, 401 autenticación, 403 permisos, 404 recurso no accesible, 409 conflicto, 429 límite, 503 dependencia temporal. Códigos estables en inglés, mensajes UI español.

## Admin
GET /admin/requests con filtros por tipo, fecha y atención; GET /admin/requests/:id; acciones de seguimiento en `docs/33`; GET /admin/requests/export?format=csv|pdf. Admin y comercial autorizados; auditoría de atención y exportaciones. CSV UTF-8 con protección contra fórmulas; PDF con referencia y snapshot.
