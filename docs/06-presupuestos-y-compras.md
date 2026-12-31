# Pedidos de presupuesto
Flujo común a los dos sitios: productos → datos → envío → confirmación, con referencia y copia por correo. **No hay pago en línea.**

- **Productos:** varios por pedido, con opciones, medidas y cantidad editables. En aberturas, «Cotizar» solicita las medidas y suma el producto al pedido.
- **Datos:** nombre, correo, teléfono, localidad, empresa opcional y mensaje. CUIT, tipo de cliente y dirección de obra, por confirmar.
- **Envío:** el servidor valida, guarda el pedido con una copia de los productos y avisa por correo a ventas. En el panel pasa por nuevo, en seguimiento y cerrado: un vendedor lo toma, queda asignado y al cerrarlo indica el resultado.
- **Precio:** solo los sillones lo muestran. El servidor lo calcula y lo guarda como referencia; el vendedor confirma el valor final. No prometer stock ni entrega.
- **WhatsApp:** alternativa visible en la ficha y en la confirmación.
- **Confiabilidad:** idempotencia al enviar. Si falla el correo, el pedido ya está guardado y se reintenta el aviso.
- **Pendiente:** destinatarios del aviso, vigencia del precio, impuestos y moneda.
