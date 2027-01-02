# Consultas

Mensajes del formulario de contacto. Código en `apps/api/src/features/inquiries`, `apps/admin/src/features/inquiries` y `apps/web/src/components/ContactForm.astro`.

## Recepción
`POST /api/v1/inquiries`, público. Pide nombre, correo y mensaje; el teléfono es opcional.
- **Doble envío:** igual que un pedido, con `idempotencyKey`. Repetirla devuelve el mismo comprobante; con otro contenido responde 409. El formulario la conserva hasta que la consulta llega, pero no al recargar la página.
- **Abuso:** diez envíos cada diez minutos por dirección, aparte del límite de los pedidos. `website` es el campo oculto: si llega completo, se descarta con una respuesta normal.
- **Aviso:** un correo pendiente (`inquiry_notification`) por cada dirección de `ORDER_NOTIFICATION_EMAILS`, guardado en la misma transacción. No hay copia a quien escribe: su dirección no está verificada y serviría para enviar spam. Hasta conectar Brevo, las consultas se ven solo en el panel.

## Seguimiento
| Ruta | Permiso |
|---|---|
| `GET /admin/inquiries`, con búsqueda, estado y sitio, y `GET /admin/inquiries/{id}` | `inquiries:read` |
| `POST /admin/inquiries/{id}/answer` y `/reopen` | `inquiries:write` |

Tienen los dos permisos el administrador y el comercial. Marcarla como respondida guarda quién y cuándo; no envía nada: se responde por correo o por teléfono. Si otra persona la cambió antes, responde 409.

## Datos personales
Nombre, correo, teléfono y mensaje no van a los registros ni a la auditoría, que solo guarda el cambio de estado. Cuánto tiempo se conservan está sin definir, como en los pedidos.
