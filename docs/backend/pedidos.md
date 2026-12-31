# Pedidos y correos

Código en `apps/api/src/features/orders` y `features/emails`. No hay pago en línea: el pedido se guarda, avisa por correo y lo sigue un vendedor.

## Recepción
`POST /api/v1/orders`, público.
- **Precio:** lo calcula el servidor. Un precio enviado por el cliente responde 400. Solo hay precio de referencia si el producto lo muestra y se eligió una variante con precio.
- **Doble envío:** el sitio genera una `idempotencyKey` por pedido. Repetirla devuelve el mismo comprobante; usarla con otro contenido responde 409. El reintento vale aunque el catálogo haya cambiado.
- **Copia:** cada producto guarda nombre, modelo, variante, línea y colores de ese momento. Cambiar o borrar el producto no la altera.
- **Oferta:** producto, variante, línea y colores tienen que estar publicados en ese sitio. Los colores de la variante son fijos; el cliente elige los tipos que ella deja abiertos.
- **Especial:** línea o colores elegidos sin una variante, en un producto que tiene variantes, quedan con `isSpecial` para consultar.
- **Color de otra variante:** si el color elegido define otra variante del producto, el ítem queda especial y sin precio, porque puede costar distinto. Se admite un color de cada tipo.
- **Medidas:** `requiresMeasures` indica al formulario que las pida. La API no las exige, porque el cliente puede no conocerlas.
- **Abuso:** diez envíos cada diez minutos por dirección IP. Detrás de un proxy, como el de Coolify, hay que definir `CLIENT_IP_HEADER`: sin ella todos los visitantes comparten el límite. `website` es un campo oculto: si llega completo, el pedido se descarta con una respuesta normal. El formulario tiene que desactivar ahí el autocompletado del navegador, para no perder pedidos reales.
- **Referencia:** `ALU-2027-000123`. Identifica el pedido en una conversación y no da acceso. Los saltos de numeración son normales.

## Seguimiento
| Acción, en `POST /admin/orders/{id}/…` | Desde | Quién |
|---|---|---|
| `take` | Nuevo | Cualquier vendedor. Si dos lo toman a la vez, lo obtiene uno y el otro recibe 409 |
| `assign` | Nuevo o en seguimiento | Un administrador o el vendedor asignado. Se envía quién lo tenía (`previousAssigneeId`): si cambió, responde 409 |
| `close`, con resultado | En seguimiento | Un administrador o el vendedor asignado |
| `reopen` | Cerrado | Un administrador o el vendedor asignado |
| `notes` | Cualquiera | Cualquier vendedor |

Todos los vendedores ven todos los pedidos. `GET /admin/orders/assignees` lista a quién se puede asignar: usuarios activos que ya definieron su contraseña. Cada paso queda en el historial del pedido, que no se edita ni se borra, con quién lo hizo y a quién se asignó. La auditoría registra el paso sin datos del cliente ni el texto de la nota.

`GET /admin/orders/export` descarga en CSV lo mismo que filtra el listado, hasta 5000 pedidos. Separa con punto y coma. Si faltan precios, el total dice «(parcial)». Un texto que una planilla ejecutaría como fórmula lleva un apóstrofo adelante; también los teléfonos que empiezan con `+`.

`GET /admin/orders/export-pdf` entrega lo mismo para leer o imprimir, hasta 1000 pedidos, con PDFKit (`export-orders-pdf.ts`). Un pedido muy largo sigue en la página siguiente.
- **No incluye** el mensaje del cliente, el CUIT ni la dirección de obra: están en el CSV y en la ficha.
- **Caracteres:** usa las fuentes estándar, que cubren el español. Un emoji sale como «?».
- **Tablas:** no se usa la de PDFKit porque recorta las tildes de las mayúsculas.
- **Fuentes:** se registran en el código para que queden dentro del paquete de producción.

Las dos exportaciones quedan en la auditoría con su formato y cantidad.

## Correos pendientes
Pedido, historial y correos se guardan juntos en una transacción: si el proveedor falla, el pedido no se pierde.
- Un aviso por cada dirección de `ORDER_NOTIFICATION_EMAILS` y una copia al cliente. Con la lista vacía solo se guarda la copia.
- `email-worker.ts` los procesa. Reintenta con esperas crecientes y tras seis intentos quedan `failed`. Un administrador los ve en `GET /admin/email-outbox` y los reintenta con `/retry`.
- Si el proceso se corta justo después de enviar, ese correo puede repetirse.
- **Desarrollo:** se marcan como enviados sin enviar nada.
- **Producción:** quedan pendientes hasta conectar Brevo. Se agrega otra implementación de `EmailSender` y se inicia en `server.ts`. Antes de hacerlo:
  - Decidir qué se hace con los acumulados, para no enviar avisos viejos.
  - Poner un tiempo máximo a cada envío: la reserva de una tanda dura cinco minutos.
  - No repetir el mensaje libre en la copia al cliente: la dirección no está verificada y serviría para enviar spam.
  - Revisar los reintentos: los seis se agotan en una hora.
- `payload` guarda referencias, nunca enlaces ni tokens. El enlace de una contraseña se crea al enviar, con `createPasswordLink`.
