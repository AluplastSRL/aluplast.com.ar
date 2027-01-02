# Seguridad

Resumen de lo implementado y de lo que falta. El detalle de acceso está en [backend/acceso-y-permisos.md](backend/acceso-y-permisos.md).

## Implementado

| Tema | Cómo | Código |
|---|---|---|
| Ingreso | Correo y contraseña de 8 caracteres o más, con minúscula, mayúscula, número y carácter especial. Sin registro público. El error no dice si el correo existe | `apps/api/src/auth` |
| Sesión | Cookie `HttpOnly`, `SameSite=Lax` y `Secure` en producción. Siete días, renovada con el uso. Se cierra al desactivar al usuario; un cambio de contraseña cierra las demás | `auth/auth.ts` |
| Permisos | Cada ruta del panel declara el suyo y la API lo comprueba siempre. Una prueba falla si falta | `core/router.ts` |
| Solicitudes de otro origen | Se rechaza un cambio del panel enviado desde otro sitio. CORS con lista de orígenes | `auth/middleware.ts`, `app.ts` |
| Abuso | Límites por dirección y por usuario, y tamaño máximo de cada cuerpo | [backend/api.md](backend/api.md) |
| Entradas | Schemas de Zod en todo lo que llega. Consultas con parámetros | `packages/schemas` |
| Archivos | Dirección firmada y con vencimiento, tamaño anunciado y contenido comprobado | `features/media` |
| Precios | Los calcula el servidor. Un precio enviado por el navegador se rechaza | `features/orders` |
| Exportación | El CSV neutraliza fórmulas. Cada descarga queda en la auditoría | `export-orders.ts` |
| Registros | Sin datos personales, tokens ni mensajes de la base | `packages/logger`, `core/errors.ts` |
| Auditoría | Quién cambió qué, con el valor anterior y el nuevo | `core/audit.ts` |
| Páginas del panel | No se muestran dentro de otro sitio, no se guardan en caché y no se indexan | `apps/admin/src/start.ts` |
| Política de contenido (CSP) del panel | Solo corre el código del panel y solo se conecta con la API. Permite estilos escritos en la página, que usan el editor y las ventanas. No se aplica en desarrollo. Con Cloudinary hay que agregar su dirección | `apps/admin/src/lib/content-policy.ts` |
| Tiempo máximo en el panel | 30 segundos por pedido, 2 minutos por exportación y 1 minuto sin avance en una subida | `lib/api-client.ts`, `media.api.ts` |
| Limpieza | Cada hora, la API borra las sesiones y los enlaces de contraseña vencidos | `auth/cleanup.ts` |
| Dependencias | `pnpm audit` sin avisos al 31/12/2026. Tres versiones corregidas se fijan en `overrides`; se quitan cuando el paquete que las trae las pida solo | `pnpm-workspace.yaml` |
| Repositorio | Controles de credenciales al commitear y en el CI | `scripts/guards` |

## Falta

| Tema | Detalle |
|---|---|
| Segundo factor | Se aprobó empezar sin él. Conviene decidirlo de nuevo, al menos para administradores, antes de producción |
| Retención de datos personales | Falta la decisión del cliente sobre cuánto se guardan los pedidos y las consultas |
| Sitios públicos | El que muestre un texto en Markdown tiene que rechazar enlaces que ejecutan código |
| Límites en memoria | Suponen un solo proceso de la API |
