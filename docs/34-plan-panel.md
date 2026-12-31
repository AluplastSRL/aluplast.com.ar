# Plan del panel de administración

Fecha: 31/12/2026. Estado: **aprobado el 31/12/2026**, incluida la exportación en PDF. Usa la API ya construida (`docs/backend/README.md`). Cubre las pantallas de `apps/admin`; no incluye los sitios públicos.

## 1. Decisiones
1. **Textos largos: editor visual**, decidido el 31/12/2026. Negrita, subtítulos, listas y enlaces. Guarda Markdown, así que la API no cambia. Una prueba comprueba que abrir y guardar un texto no altera su formato.
2. **Aspecto neutro y propio**, decidido el 31/12/2026. Fondo blanco y grises, logo de Aluplast y azul institucional en lo seleccionado y los botones principales. Rojo solo para acciones peligrosas. No depende del diseño de los sitios. En P1 se muestran capturas del ingreso, el menú y un listado antes de seguir.

## 2. Pantallas

| Sección | Pantallas | admin | user | comercial |
|---|---|---|---|---|
| Acceso | Ingresar, recuperar y definir contraseña, cambiar la propia | Sí | Sí | Sí |
| Inicio | Pedidos nuevos y propios; borradores de contenido; correos fallidos. Cada rol ve lo suyo | Sí | Sí | Sí |
| Pedidos | Listado con filtros y exportación. Detalle con cliente, productos, historial y acciones | Sí | No | Sí |
| Productos | Listado y editor | Sí | Sí | Solo ver |
| Catálogo | Categorías en dos niveles, líneas, colores y telas, atributos y filtros | Sí | Sí | Solo ver |
| Contenido | Obras, novedades, servicios, sucursales, empresas, preguntas y reseñas | Sí | Sí | No |
| Sitios | Bloques fijos de cada sitio: portada, trayectoria, contacto y otros | Sí | Sí | No |
| Redirecciones | Listado y edición | Sí | Solo ver | No |
| Usuarios | Listado, invitación, rol, activar y desactivar | Sí | No | No |
| Sistema | Auditoría y correos | Sí | No | No |

La papelera es un filtro de cada listado. Restaurar y borrar definitivamente solo aparece para administradores.

### Editor de producto
Pestañas, y se ocultan las que no aplican:
1. **General:** nombre, descripción, beneficios, especificaciones, si pide medidas y si muestra precio.
2. **Sitios:** en cuál se publica, con URL, categorías, destacado, SEO y estado de cada uno.
3. **Líneas y colores:** líneas del producto y colores disponibles en cada una.
4. **Modelos:** código y medidas.
5. **Variantes y precios:** combinaciones ofrecidas, disponibilidad y precio.
6. **Archivos:** fotos, videos y documentos, por línea o variante, en orden.
7. **Filtros:** valores de los atributos.
8. **Relacionados.**

## 3. Reglas de uso
- El menú y los botones siguen los permisos de `@repo/schemas`. Es solo comodidad: la API los comprueba siempre.
- Lo publicado cambia al guardar, y el botón lo dice: «Guardar y publicar cambios».
- Salir con cambios sin guardar pide confirmación. Archivar, eliminar y borrar definitivamente, también.
- Los errores de la API se muestran junto a su campo, en español.
- Los archivos se suben desde el campo que los usa. No hay biblioteca central visible, como se aprobó.
- Se ordena arrastrando y también con botones de subir y bajar, para el teclado.
- Funciona en el celular, sobre todo Pedidos. Los listados pasan a tarjetas.
- Los filtros quedan en la URL, para compartir o volver atrás.
- Teclado completo, foco visible y contraste AA.

## 4. Arquitectura
- **Dibujo en el navegador.** El panel pide los datos a la API con la cookie de sesión. TanStack Start sirve la página, pero las rutas con sesión van con `ssr: false`: no necesitan buscadores y así el servidor del panel no maneja sesiones.
- **Dominios:** panel y API tienen que compartir dominio principal, por ejemplo `admin.` y `api.`, para que el navegador envíe la cookie.
- **Dirección de la API:** se lee al arrancar y no al compilar, para usar la misma imagen en staging y producción.
- **Un cliente HTTP dentro de `apps/admin`:** valida las respuestas con `@repo/schemas`. No se crea un paquete hasta que los sitios lo necesiten.
- **Una base común** de listado, formulario y acciones para categorías, líneas, colores y las siete secciones de contenido, igual que en la API. Productos, pedidos y bloques fijos tienen pantallas propias.

### Dependencias nuevas
| Librería | Versión | Para qué |
|---|---|---|
| `react-hook-form` y `@hookform/resolvers` | 7.94.0 y 7.1.2 | Formularios con los schemas existentes. La primera ya estaba aprobada |
| `radix-ui` | 1.10.1 | Diálogos, menús, pestañas y selectores accesibles. Ya aprobada |
| `@tanstack/react-query` | 5.109.0 | Pedir, guardar en memoria y actualizar datos |
| `@dnd-kit/react` | 0.5.4 | Ordenar arrastrando. Aún no llegó a la versión 1 |
| `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit` y `@tiptap/markdown` | 3.35.3 | Editor visual que lee y guarda Markdown |
| `lucide-react` | 1.97.0 | Íconos |
| `@testing-library/react` | 16.3.3 | Pruebas de componentes, solo en desarrollo |

Se fijan versiones exactas y se vuelve a revisar su documentación al incorporarlas. No se agrega una librería de tablas: la API ya filtra, ordena y pagina.

## 5. Etapas

| Etapa | Contenido | Se considera terminada cuando |
|---|---|---|
| P1 | Base: componentes, menú por permisos, cliente de la API, ingreso, contraseñas y usuarios | Un administrador invita a alguien, que define su contraseña e ingresa |
| P2 | Pedidos e Inicio, con exportación en CSV y PDF | Un vendedor toma, sigue, cierra y exporta en los dos formatos |
| P3 | Base común de listados y formularios, categorías, líneas, colores, atributos y archivos | Se carga y publica todo lo que un producto necesita |
| P4 | Editor de productos | Se carga un producto completo y se publica en cada sitio |
| P5 | Contenido, bloques fijos y redirecciones | Se administran todas las secciones de `docs/32` |
| P6 | Auditoría, correos, revisión de accesibilidad y celular, recorrido completo | Las pruebas e2e recorren el panel con los tres roles |

Pedidos va temprano porque es chico y prueba la base con un uso real. Cada etapa lleva pruebas, revisión independiente, documentación en `docs/panel/` y su PR.

Pruebas: componentes y reglas con Vitest; recorridos con Playwright contra la API y PostgreSQL locales. Las e2e del panel se suman al CI.

## 6. Límites
- **Vista previa:** la API ya da el enlace, pero lo muestra el sitio. El botón se activa cuando existan esas páginas.
- **Archivos en producción:** necesitan Cloudinary.
- **Correos:** hasta conectar Brevo, la invitación se copia y se envía a mano, y «olvidé mi contraseña» no llega. Un administrador no puede hoy generar un enlace para quien ya tiene contraseña: P1 agrega esa ruta en la API.
- **Exportación en PDF:** entra en P2 y la genera la API, con los mismos filtros, permiso y auditoría que el CSV. La librería se elige con aprobación antes de empezar P2.
- **Datos reales:** el panel se prueba con datos ficticios. La importación del sitio anterior es otra tarea.
