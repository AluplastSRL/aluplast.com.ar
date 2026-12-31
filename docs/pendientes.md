# Pendientes

Lista única de lo que falta, al 31/12/2026. Al resolver algo, borrarlo de acá y anotarlo en [progreso.md](progreso.md).

## Decisiones propias

| Tema | Detalle |
|---|---|
| D01, visibilidad del repositorio | Sigue público. Pasarlo a privado o cambiar la regla de `AGENTS.md` sobre los push |
| D02, staging | Dónde y con qué recursos, sin afectar al sitio actual |
| Segundo factor para administradores | Recomendado antes de producción |
| Color en uso que se deja de ofrecer | Hoy el panel avisa y la API lo permite. Se recomienda impedirlo |
| Mejoras de seguridad | Ver «Falta» en [seguridad.md](seguridad.md) |

## Del cliente

La lista de preguntas está en [32-pedido-cliente-2026-12-30.md](32-pedido-cliente-2026-12-30.md).

| Tema | Bloquea |
|---|---|
| Acceso a Search Console | URLs duplicadas y redirecciones |
| Validación del inventario, las líneas y las variantes (G1, D04, D05, D06) | Importar el catálogo |
| Precios de sillones, moneda, impuestos y vigencia (D03) | Mostrar precios |
| Sucursales: teléfonos, direcciones y horarios | Publicarlas |
| Logos en vectorial, fotos y videos originales | Diseño final |
| Destinatarios de los avisos de pedidos | Producción |
| Cuentas de Cloudinary, Brevo, Sentry, R2, Google Business y Meta | Conectar cada proveedor |
| Cuánto tiempo se guardan los datos personales | Producción |

## Desarrollo

| Tema | Depende de |
|---|---|
| Diseño aprobado de los dos sitios (G3) | Aprobación. En pausa |
| Pantallas públicas, con vista previa y sin compartir un solo límite de la API | Diseño |
| Botón de vista previa en el panel | Pantallas públicas |
| Importación del catálogo anterior | G1 |
| Cloudinary, Brevo, Sentry y backups en R2 | Cuentas |
| Reseñas de Google y publicaciones de Meta automáticas | Permisos de las cuentas |
| Migraciones y primer administrador desde una imagen | Nada. Hoy se ejecutan desde una copia del repositorio |
| Staging y producción | [despliegue.md](despliegue.md) |

## Comprobar con personas o equipos reales

- Panel con lector de pantalla y en un teléfono.
- `pnpm admin:create` en una terminal.
- Envío de correos, cuando esté conectado.
