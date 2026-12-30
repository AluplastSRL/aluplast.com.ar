# 3. Primera ronda de preguntas

Las agrupé para que podamos resolverlas por bloques. Podés responder con el número y una frase. Si preferís delegarme alguna decisión, poné **«decidilo vos»**.

## A. Infraestructura y stack

**1. ¿Qué VPS tenemos actualmente?**

Proveedor, sistema operativo, CPU, RAM y disco. ¿Hay otros servicios alojados ahí?

**2. ¿Cómo querés desplegar?**

Mi recomendación inicial es Docker Compose en el VPS, con despliegue automatizado desde GitHub Actions.

¿Te sirve?

**3. ¿Qué stack preferís?**

Por tu experiencia con Hospeda, propondría esta base.

| Capa              | Propuesta inicial                                |
| ----------------- | ------------------------------------------------ |
| Monorepo          | pnpm + Turborepo                                 |
| Web institucional | Astro + React                                    |
| Design            | Astro + React                                    |
| Admin             | TanStack Start                                   |
| API               | Hono                                             |
| Base de datos     | PostgreSQL                                       |
| ORM               | Drizzle                                          |
| Validación        | Zod                                              |
| UI                | Tailwind CSS + Radix                             |
| Formularios       | React Hook Form                                  |
| Tests             | Vitest + Playwright                              |
| Infraestructura   | Docker Compose                                   |
| Archivos          | S3 compatible o almacenamiento local persistente |

¿Querés reutilizar el enfoque de Hospeda o tenés preferencias distintas?

**4. ¿Dónde alojamos imágenes y PDFs?**

- Cloudflare R2.
- Disco del VPS.
- Otro proveedor.
- Decidir según costos y mantenimiento.

**5. ¿Qué servicios ya contrató el cliente?**

Necesito conocer proveedor de DNS/CDN, correo, dominio y accesos disponibles. No me pases contraseñas ni claves privadas acá.

**6. ¿Repositorio privado en GitHub?**

¿Lo creamos bajo tu cuenta, una organización propia o una cuenta del cliente?

---

## B. Catálogo institucional

**7. ¿De dónde salen los productos actuales?**

¿Tenemos acceso a la base de datos, CMS, API o solamente al sitio público?

**8. ¿Cuántos productos y categorías estimás que hay?**

Si no sabés, lo relevamos antes de definir la migración.

**9. ¿Qué estructura comercial tienen las aberturas?**

Por ejemplo.

- Categoría → subcategoría → línea → producto → modelo.
- Categoría → línea → producto.
- Otra estructura.

¿Un producto puede pertenecer a varias categorías?

**10. ¿Qué características deben tener los productos?**

Además de descripción, fotos, medidas y PDFs, ¿necesitamos atributos configurables como material, apertura, serie, aislamiento y terminación?

Recomiendo atributos configurables por categoría.

**11. ¿Se muestran precios en algún catálogo?**

Mi lectura del contrato apunta a cotización personalizada sin precios públicos. ¿Es así?

**12. ¿Qué filtros necesita el catálogo?**

Por ejemplo material, línea, tipo de apertura, categoría y terminación.

**13. ¿Los colores y acabados son globales?**

¿O cada línea/producto tiene su propia disponibilidad de colores, texturas y muestras?

---

## C. Aluplast Design

**14. ¿NET y SOFT son líneas, colecciones o familias?**

Necesito confirmar la terminología comercial para que el modelo de datos y el panel usen los nombres correctos.

**15. ¿Qué nivel de previsualización esperan?**

Este es uno de los puntos más importantes.

- Cambiar entre fotos existentes de cada combinación.
- Cambiar colores sobre imágenes preparadas.
- Componer varias capas de imágenes para estructura y tapizado.

El configurador 3D está excluido por contrato.

**16. ¿El cliente va a entregar imágenes de todas las variantes?**

Si no, necesitamos acordar cómo representar las combinaciones sin inventar renders ni prometer imágenes inexistentes.

**17. ¿Qué variantes se pueden elegir?**

¿Estructura, anodizado, pintura, tela, color de tela, medidas u otras?

**18. ¿Se pueden agregar varias piezas al presupuesto?**

Ejemplo.

- 2 sillones NET, estructura natural, tela negra.
- 1 mesa SOFT, gris microtexturado.

Mi recomendación es que sí, con un resumen editable antes de enviar.

**19. ¿Qué pasa si una combinación no existe?**

¿Se oculta, se deshabilita o se permite pedir una combinación especial mediante una consulta?

**20. ¿Las instrucciones de armado son por producto o por colección?**

¿PDF, video o ambos?

---

## D. Solicitudes y contacto

**21. ¿Qué datos pedimos al solicitar presupuesto?**

Propongo nombre, email, teléfono/WhatsApp, localidad, mensaje opcional y productos seleccionados.

¿Necesitan CUIT, empresa, tipo de cliente o dirección de obra?

**22. ¿A quién se envían los presupuestos?**

¿Un email general, distintos destinatarios por sucursal o por tipo de producto?

**23. ¿El cliente debe recibir una copia automática?**

Con número de referencia, productos, variantes y datos de contacto de Aluplast.

**24. ¿Qué servicio de correo usamos para envíos transaccionales?**

¿SMTP del hosting contratado, Brevo, Resend u otro?

**25. ¿El presupuesto de la web institucional y Design comparte el mismo flujo?**

Recomiendo una base compartida con formularios y reglas específicos por sitio.

**26. ¿Qué exportación necesitan?**

CSV para Excel sería mi opción inicial. ¿También requieren XLSX o PDF?

**27. ¿Cómo quieren usar WhatsApp?**

¿Botón directo por sucursal, mensaje prearmado por producto y acceso desde el resumen de cotización?

---

## E. Panel de administración

**28. ¿Qué roles necesita el cliente?**

Propongo inicialmente.

| Rol                  | Acceso                                |
| -------------------- | ------------------------------------- |
| Superadministrador   | Todo, usuarios e integraciones        |
| Administrador        | Contenidos y solicitudes              |
| Editor institucional | Catálogo y contenidos principales     |
| Editor Design        | Catálogo y contenidos Design          |
| Comercial            | Consulta y exportación de solicitudes |

¿Son demasiados? ¿Hay empleados que solo deban ver ciertas sucursales?

**29. ¿Quién crea usuarios?**

Recomiendo alta desde el panel por un administrador, con invitación para definir contraseña.

**30. ¿Necesitamos borradores y publicación?**

Mi recomendación es `draft`, `published` y `archived`, con vista previa antes de publicar.

**31. ¿Necesitan historial de cambios?**

Por ejemplo saber quién modificó un producto y cuándo. Podemos incorporar auditoría de acciones sin implementar un sistema completo de versionado editorial.

**32. ¿Qué tan flexible debe ser el editor de páginas?**

- Campos definidos por plantilla.
- Bloques de contenido reutilizables.
- Constructor libre de páginas.

Recomiendo plantillas con bloques controlados. Facilita mantener el diseño y evita que el cliente pueda romper la presentación.

**33. ¿Necesitan gestión centralizada de archivos?**

Biblioteca multimedia con búsqueda, texto alternativo, reemplazo, referencias y control de archivos usados.

**34. ¿Las modificaciones deben publicarse inmediatamente?**

¿O necesitan aprobación editorial por otra persona?

---

## F. Diseño visual y UX

**35. ¿Qué le gusta específicamente al cliente de Leffler-Dietz?**

- Estética general.
- Fotografías grandes.
- Presentación industrial.
- Estructura de páginas.
- Animaciones.
- Otro.

**36. ¿Qué le gusta específicamente de Alucraft?**

¿El estilo de mobiliario premium, el catálogo, la presentación de materiales o la experiencia comercial?

**37. ¿Tenemos identidad corporativa oficial?**

Logo vectorial, colores, tipografías, manual de marca y fotografías originales.

**38. ¿Design debe tener identidad propia?**

Mi propuesta es compartir la marca madre y definir una dirección visual más editorial para Design.

¿Querés que sean visualmente cercanos o que Design se perciba como una marca diferenciada?

**39. ¿Tenemos fotografías profesionales y renders?**

¿El cliente los entrega antes del diseño o debemos trabajar con material provisional?

**40. ¿Qué nivel de animación buscamos?**

- Transiciones discretas y rápidas.
- Animaciones por scroll y galerías dinámicas.
- Experiencia visual más elaborada, cuidando rendimiento y accesibilidad.

**41. ¿Querés definir primero wireframes y luego diseño visual?**

Recomiendo validar estructura y recorridos antes de producir las pantallas definitivas.

---

## G. Contenidos y navegación

**42. ¿Conservamos todas las secciones actuales?**

Especialmente asociados, noticias, servicios, proyectos y sucursales. Debemos inventariarlas para cumplir el contrato.

**43. ¿Los asociados son empresas, distribuidores o marcas?**

¿Tienen ficha propia, enlace externo y ubicación?

**44. ¿Las sucursales necesitan página individual?**

Recomiendo una ficha por sucursal con dirección, horarios, contacto, mapa y CTA.

**45. ¿Noticias y proyectos necesitan categorías?**

¿O alcanza con listados y fichas individuales?

**46. ¿Quién prepara los textos finales?**

El contrato asigna al cliente la provisión de contenidos. ¿Vos vas a editar y mejorar lo existente como parte del trabajo?

**47. ¿Solo español argentino?**

Recomiendo dejar traducciones fuera de esta entrega si no fueron contratadas.

**48. ¿Tenemos acceso a Search Console y Analytics?**

Nos serviría para identificar URLs importantes, tráfico orgánico y prioridades de migración.

---

## H. Google y Meta

**49. ¿Qué perfiles de Google Business tienen?**

¿Uno por sucursal? ¿Cuáles deben mostrar reseñas y dónde?

**50. ¿Qué redes de Meta quieren integrar?**

¿Instagram, Facebook o ambas?

**51. ¿Qué publicaciones quieren mostrar?**

Últimas publicaciones automáticamente, publicaciones seleccionadas desde el panel o una combinación.

**52. ¿Quién será el administrador de las cuentas?**

El cliente debe conectar sus propias cuentas desde el panel, sin compartir sus credenciales con vos.

Estas integraciones requieren validar permisos y disponibilidad de las APIs oficiales. No conviene fijar el diseño definitivo hasta verificar qué acceso permiten.

---

## I. Seguridad y operación

**53. ¿Qué nivel de autenticación querés para el panel?**

Mi propuesta es sesiones seguras mediante cookies HTTP-only, contraseñas robustas, recuperación por email y permisos verificados en el backend.

¿Agregamos segundo factor para administradores?

**54. ¿Qué herramientas de monitoreo preferís?**

Podemos evaluar Sentry para errores y una herramienta de disponibilidad compatible con el presupuesto.

¿Ya tenés alguna cuenta o servicio elegido?

**55. ¿Dónde guardamos backups?**

Recomiendo una copia fuera del VPS, incluyendo PostgreSQL y archivos multimedia.

¿Tenemos almacenamiento externo disponible?

**56. ¿Qué ambientes querés?**

Propongo desarrollo local, staging con subdominios temporales y producción. Staging con `noindex` y `nofollow`, más control de acceso cuando corresponda.

**57. ¿Querés CI/CD automático?**

Mi propuesta es ejecutar lint, tipos, tests y build en cada PR, desplegar staging desde una rama definida y producción mediante una release aprobada.

---

## J. Desarrollo y documentación para Claude

**58. ¿Claude va a implementar todo desde cero?**

¿O vos vas a crear el monorepo y después Claude desarrolla por etapas?

**59. ¿Querés una documentación única o un conjunto de archivos Markdown en el repositorio?**

Recomiendo archivos separados, versionados junto al código.

**60. ¿Querés que preparemos tareas ejecutables por etapas?**

Mi recomendación es incluir dependencias, criterios de aceptación, pruebas y definición de terminado para cada tarea.

**61. ¿Qué nivel de cobertura de tests querés exigir?**

Prefiero establecer cobertura de los flujos críticos y reglas de negocio, con pruebas de integración de base de datos y E2E para los recorridos principales.

**62. ¿Hay convenciones tuyas que debamos respetar?**

Por ejemplo.

- Nombres de archivos y carpetas.
- Inglés para código y español para interfaz.
- Componentes funcionales.
- Server actions o API REST.
- Estructura por funcionalidades.
- Reglas de imports.
- Formato de commits.
- Estrategia de ramas.

Si no tenés preferencias, las defino y documento.