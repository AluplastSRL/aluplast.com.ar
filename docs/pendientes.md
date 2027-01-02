# Pendientes

Lista única de lo que falta, al 01/01/2027. Al resolver algo, borrarlo de acá y anotarlo en [progreso.md](progreso.md).

## Decisiones propias

| Tema | Detalle |
|---|---|
| D01, visibilidad del repositorio | Sigue público. Pasarlo a privado o cambiar la regla de `AGENTS.md` sobre los push |
| D02, staging | Dónde y con qué recursos, sin afectar al sitio actual |
| Segundo factor para administradores | Recomendado antes de producción. Lo demás que falta está en [seguridad.md](seguridad.md) |

## Del cliente

La lista de preguntas está en [32-pedido-cliente-2026-12-30.md](32-pedido-cliente-2026-12-30.md).

| Tema | Bloquea |
|---|---|
| Acceso a Search Console | URLs duplicadas y redirecciones |
| Validación del inventario, las líneas y las variantes (G1, D04, D05, D06) | Importar el catálogo |
| Precios de sillones, moneda, impuestos y vigencia (D03) | Mostrar precios |
| Sucursales: teléfonos, direcciones y horarios | Publicarlas |
| Logos en vectorial, fotos y videos originales | Diseño final |
| Validar los textos de [36-textos-para-validar.md](36-textos-para-validar.md) y cargarlos | Descripciones de categorías y preguntas frecuentes |
| Foto o video real de la portada, y logo cuadrado de al menos 112 px | Imagen al compartir y resultado en Google |
| Destinatarios de los avisos de pedidos | Producción |
| Cuentas de Cloudinary, Brevo, Sentry, R2, Google Business y Meta | Conectar cada proveedor |
| Cuánto tiempo se guardan los datos personales | Producción |

## Desarrollo

| Tema | Depende de |
|---|---|
| Sitio Design (S5 de [35-plan-sitios.md](35-plan-sitios.md)) | Aprobar la etapa |
| Fotos livianas en el institucional: el inicio pesa unos 9 MB y el catálogo 15 MB porque se sirven las originales. El sitio ya pide cada tamaño | Cloudinary |
| Botón de vista previa en el panel | Pantallas públicas |
| Importación definitiva del catálogo anterior. Para probar ya está `pnpm legacy:load` | G1 |
| Cloudinary, Brevo, Sentry y backups en R2 | Cuentas |
| Reseñas de Google y publicaciones de Meta automáticas | Permisos de las cuentas |
| Migraciones y primer administrador desde una imagen | Nada. Hoy se ejecutan desde una copia del repositorio |
| Límite de la API para el sitio: todas las visitas salen de la misma dirección y comparten 1200 pedidos por minuto. La copia en memoria lo alivia, pero muchas direcciones inexistentes o búsquedas lo agotan. Exceptuar al sitio por red interna o con una clave | Definir el servidor, antes de publicar |
| Staging y producción | [despliegue.md](despliegue.md) |

## Comprobar con personas o equipos reales

- Panel con lector de pantalla y en un teléfono.
- Sitio institucional en Safari, en teléfonos reales y con lector de pantalla.
- `pnpm admin:create` en una terminal.
- Envío de correos, cuando esté conectado.
