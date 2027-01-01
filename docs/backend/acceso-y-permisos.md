# Acceso y permisos

Código en `apps/api/src/auth` y `apps/api/src/features/users`. Usa Better Auth 1.7.32 con correo y contraseña. No hay registro público.

## Dónde está cada cosa
| Archivo | Qué hace |
|---|---|
| `auth/auth.ts` | Configuración de Better Auth: sesión, contraseñas y límites |
| `auth/auth.routes.ts` | Únicas operaciones expuestas y sus errores en el formato común |
| `auth/middleware.ts` | `requireSession`, `requireTrustedOrigin` y `requirePermission` |
| `auth/password-link.ts` | Enlace de un solo uso para elegir contraseña |
| `auth/first-admin.ts` | Alta del primer administrador |
| `features/users` | Invitar, cambiar rol, activar y desactivar |
| `packages/schemas/src/access/permissions.ts` | Qué puede hacer cada rol |

## Cómo se protege una ruta
1. Todo lo que está bajo `/api/v1/admin/` exige una sesión válida, aunque la ruta no exista.
2. Un cambio enviado desde otro origen se rechaza, además de la cookie `SameSite=Lax`.
3. `adminRoute` obliga a declarar el permiso. `null` significa que alcanza con la sesión.

El permiso se comprueba antes de validar los datos y se publica en OpenAPI como `x-permission`. Una prueba falla si una ruta del panel no lo declara. La sesión se lee de la base en cada pedido, por eso un cambio de rol o una desactivación rigen de inmediato.

Para agregar un permiso: sumarlo en `permissions.ts`, asignarlo a los roles y usarlo en `adminRoute`.

## Rutas
| Ruta | Uso |
|---|---|
| `POST /api/auth/sign-in/email` | Ingreso con `email` y `password` |
| `POST /api/auth/sign-out` | Salida |
| `POST /api/auth/request-password-reset` | Pide recuperar la contraseña. Responde igual si el correo no existe |
| `POST /api/auth/reset-password` | Elige la contraseña con `token` y `newPassword`. Sirve para invitaciones y recuperación |
| `POST /api/auth/change-password` | Cambio con la sesión abierta |

Cualquier otra ruta de Better Auth responde 404. Los errores usan el formato común y un rechazo de credenciales no explica el motivo. La sesión viaja solo en la cookie.

| Ruta | Uso |
|---|---|
| `GET /api/v1/admin/me` | Usuario actual y sus permisos, para que el panel muestre u oculte acciones |
| `/api/v1/admin/users` | Administración de usuarios, solo para `admin` |

El panel llama a la API con `credentials: 'include'`. En producción, panel y API deben compartir el dominio principal para que la cookie funcione.

## Invitaciones y recuperación
- Al invitar, la API devuelve el enlace una sola vez y el administrador lo comparte. Vence a las 72 horas.
- El enlace abre `/definir-contrasena/#token=…` en el panel. El fragmento no viaja al servidor ni aparece en sus registros.
- Los tokens se guardan con hash. No se escriben en registros, auditoría ni correos pendientes.
- La recuperación deja un correo pendiente por usuario y hora. No llega a nadie hasta conectar el envío; mientras tanto, un administrador genera el enlace con `POST /api/v1/admin/users/{id}/password-link` y lo comparte. Vence a las 24 horas, la contraseña anterior sirve hasta elegir la nueva y la auditoría registra quién lo pidió.
- Un enlace nuevo anula los anteriores del mismo usuario. También los anulan elegir una contraseña, desactivar y activar.
- Elegir una contraseña nueva cierra las otras sesiones y queda en la auditoría.

## Reglas
- La contraseña tiene de 8 a 128 caracteres, con minúscula, mayúscula, número y carácter especial. Un espacio o una letra con acento no cuentan como especial. Las reglas están en `packages/schemas/src/access/password.ts` y las usan la API, el panel y `admin:create`. Una contraseña anterior sigue sirviendo hasta que se cambie. La sesión dura 7 días y se renueva con el uso.
- Los usuarios se desactivan, no se borran. Desactivar y activar cierran sus sesiones.
- Siempre queda al menos un administrador activo, incluso con dos cambios simultáneos.
- Hay 5 intentos de ingreso por minuto y por dirección. Los contadores viven en memoria: suponen un solo proceso de la API.
- La dirección del visitante sale de la conexión o de la cabecera indicada en `CLIENT_IP_HEADER`. Se usa el último valor de la lista, que es el que agrega el proxy. Definirla solo si todo el tráfico pasa por ese proxy. Sin ella, detrás de un proxy todos los visitantes comparten el límite.

## Primer administrador
```sh
pnpm admin:create
```
Pide nombre, correo y contraseña en la terminal, sin mostrarla. Se niega si ya hay un administrador.

Para crearlo en un servidor, ejecutar el comando desde una copia del repositorio con `DATABASE_URL` apuntando a esa base. La imagen de la API no lo incluye, igual que las migraciones.
