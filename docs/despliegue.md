# Primer despliegue

**Nada de esto se ejecutó.** Es la guía para cuando se autorice. Requiere las decisiones D01 y D02 de la [auditoría](auditoria-arranque.md) y los gates G4 y G5 de [31-arranque-y-decisiones.md](31-arranque-y-decisiones.md). Los recursos propuestos para Coolify están en [bootstrap.md](bootstrap.md).

## Antes

1. Definir los dominios. El panel y la API tienen que compartir el dominio principal: si no, la cookie de la sesión no funciona.
2. Decidir cómo conviven staging y el sitio actual en el servidor (D02), y con qué límites de memoria.
3. Conectar los proveedores o aceptar lo que no va a funcionar:
   - Sin Cloudinary, la API en producción no permite subir archivos.
   - Sin Brevo, los correos quedan pendientes. Antes de conectarlo, revisar la lista de [backend/pedidos.md](backend/pedidos.md), sobre todo qué hacer con los acumulados.
4. Tener backups de PostgreSQL fuera del servidor y una restauración probada.

## Variables que no pueden faltar

| App | Variable | Cuidado |
|---|---|---|
| api | `DATABASE_URL` | La base no debe tener puerto público |
| api | `AUTH_SECRET` | Valor largo y aleatorio, distinto en staging y producción. Cambiarlo cierra todas las sesiones |
| api | `API_URL`, `ADMIN_URL`, `WEB_URL`, `DESIGN_URL` | Direcciones públicas, con `https` |
| api | `CLIENT_IP_HEADER` | La cabecera que agrega el proxy. Sin ella, el límite general no se aplica y todas las visitas comparten los demás límites por dirección. Definirla solo si todo el tráfico pasa por el proxy |
| api | `ORDER_NOTIFICATION_EMAILS` | Quién recibe el aviso de un pedido o de una consulta. Vacía, nadie se entera por correo |
| admin | `API_URL` | Dirección pública de la API |
| web | `API_URL`, `DESIGN_URL`, `WEB_URL` | Direcciones públicas de la API, del sitio Design y del propio sitio, con `https`. El sitio no sigue redirecciones de la API |
| api y web | `SITE_KEY` | El mismo valor aleatorio en las dos. Sin ella, todas las visitas del sitio comparten un solo límite en la API |
| web | `CLIENT_IP_HEADER` | La misma cabecera que en la API, con la dirección sola, sin puerto. Obligatoria si hay `SITE_KEY`. Comprobarla al desplegar: pedir más de 300 páginas en un minuto tiene que responder 429 |
| web | `ALLOW_INDEXING` | `true` solo en producción y recién en el lanzamiento (G5). En staging no se define: todas las páginas piden no ser indexadas |

La lista completa está en [bootstrap.md](bootstrap.md). Sin `NODE_ENV`, la API se comporta como en producción.

## Pasos

1. Crear la base y aplicar las migraciones. La imagen de la API no las incluye: se ejecutan desde una copia del repositorio, en la misma versión que se despliega, con `DATABASE_URL` apuntando a esa base:

   ```sh
   pnpm db:migrate
   ```

2. Desplegar la API. `/health` dice que el proceso vive y `/ready`, que llega a la base.
3. Crear el primer administrador, desde la copia y con la misma variable. Pide la contraseña en la terminal:

   ```sh
   pnpm admin:create
   ```

4. Desplegar el panel y los sitios. **No** ejecutar `pnpm db:seed` ni `pnpm legacy:load`: son datos ficticios o sin validar.
5. Comprobar: ingreso, alta de un usuario, un pedido de prueba, su aviso y una exportación.
6. Revisar que el proxy del panel no guarde la parte de la dirección que sigue a `?`: puede tener el nombre o el correo de un cliente.

La base no tiene puerto público, así que los pasos 1 y 3 necesitan una conexión interna o un túnel. Cómo hacerlo en el servidor está sin definir.

## Cada despliegue siguiente

1. Backup.
2. Migraciones, y después la API. Una migración tiene que funcionar también con la versión anterior de la API, que sigue atendiendo hasta el cambio.
3. Panel y sitios, enseguida: mientras tanto, el panel anterior puede no mostrar Auditoría o Correos si ya hay registros de un tipo nuevo.

**Volver atrás:** desplegar la imagen anterior. Las migraciones no tienen vuelta automática. Restaurar un backup pierde los pedidos y las consultas recibidos después. Exportar antes los pedidos; las consultas no tienen exportación y hay que copiarlas del panel.

## Correo y DNS

No tocar MX, SPF, DKIM, DMARC ni los hosts de correo. El corte del dominio es el gate G5 y necesita autorización explícita.
