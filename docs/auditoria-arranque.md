# Auditoría de arranque

Fecha: 30/12/2026. Alcance: `CLAUDE.md`, `README.md`, `docs/01` a `docs/31`, `docs/wireframes.pdf` y `prompts/00` a `prompts/03`. Prevalece `docs/31` en caso de conflicto.

Nota: después de la auditoría, `AGENTS.md` reemplazó a `CLAUDE.md` y `prompts/` quedó fuera del repositorio. Las menciones a `CLAUDE` como fuente se refieren al archivo original.

## 1. Resumen

1. El repositorio remoto `AluplastSRL/aluplast.com.ar` es **público** y está vacío. La documentación exige un repositorio privado. No conviene hacer el primer push hasta cambiarlo.
2. El sitio público ya no es la aplicación original: es una **copia estática** servida desde el VPS nuevo desde el 19/12/2026. La «producción vieja intacta» convive en el mismo servidor donde se planea el staging.
3. El recuento de 101 fichas corresponde **solo al catálogo institucional**. Design tiene otras 15, de las cuales 10 repiten el slug de una ficha institucional.
4. **No hay precios visibles** en ninguno de los dos catálogos. Design los necesita y deben venir del cliente. Hay un único valor oculto en los datos del buscador (ver C05).
5. No existe un módulo de noticias propio: la sección muestra publicaciones de redes congeladas en el espejo.

Ninguno de estos puntos impide la extracción ni el bootstrap local.

## 2. Estado del repositorio y del entorno

| Elemento | Estado observado |
|---|---|
| Rama | `main`, sin commits. Todos los archivos están sin versionar |
| Remoto | `https://github.com/AluplastSRL/aluplast.com.ar.git`: público, vacío, permiso WRITE |
| Herramientas locales | Node 22.23.5, pnpm 10.17.0, Docker 28.2.2, Compose 5.8.1 |
| Puertos ocupados | 5433, 5436, 6381 y 3010 (otros proyectos) |
| Acceso a Hospeda | Disponible por clon local `hospeda2`, commit `f7c1f112c079` |

Material previo hallado fuera del repositorio, en la carpeta padre: `site/` y `sitioviejo/` (espejo estático), `tools/api-cache/` (227 respuestas de la API del proveedor anterior, todas con estado 200) y `dns/` (exportación de zona). No se modificó.

## 3. Hechos verificados y hechos de sesiones anteriores

### Verificados hoy
- `robots.txt` permite el recorrido completo y el sitemap declara 219 URLs.
- El HTML público de la ficha Línea 4000 tiene el mismo SHA-256 que la copia local `site/`. Se comparó una sola página.
- Los nameservers son de Cloudflare (`danica`, `vern`) y el MX es `mail.aluplast.com.ar`.
- El JavaScript del espejo contiene referencias a `api.dsnempresas.com.ar`.
- Categorías institucionales: Aberturas 14, Barandas 6, Control solar 13, Fachadas 5, Mamparas 19, Muebles 10, Garaje 4, Puertas interiores 21, Vidrios 9. Suman 101.
- Los listados de 12 en Mamparas y Puertas interiores se explican por el tamaño de página predeterminado, que es 12.
- Dos fichas en estado «Borrador» son visibles públicamente: `barandaminiposte` (institucional) y `sillonsimplealuminiosoft` (Design).

La extracción F00 confirmó estos recuentos contra el sitio público y contra la caché local de la API del 15/12/2026. Ver `data/legacy/report.md`.

### Tomados de notas de trabajo previas, a confirmar
- El corte de DNS al VPS se hizo el 19/12/2026 y la aplicación `sitio-viejo` corre en el Coolify de ese VPS.
- El sistema operativo del VPS es Ubuntu 24.04.
- Los formularios del espejo siguen enviando a la API del proveedor anterior (DSN).
- El correo está en un servidor separado del VPS.
- Hay una nota sobre un plan de 2 vCPU/4 GB; `docs/31` indica 4 vCPU/8 GB. No se inspeccionó el servidor.

## 4. Matriz requisito / fuente / estado

Estados: **Aprobado** (en `docs/31`), **Propuesta** (sin cerrar), **Pendiente** (falta información).

| Requisito | Fuente | Estado |
|---|---|---|
| Dos sitios públicos, admin y API compartidos | 01, 07, 31 | Aprobado. La separación en dos apps Astro es propuesta, habilitada por el prompt 02 |
| Stack pnpm/Turbo, Astro, TanStack Start, Hono, PostgreSQL/Drizzle | CLAUDE, 07, 31 | Aprobado |
| Español único, código en inglés | 01, 17, 31 | Aprobado |
| Roles admin, user y comercial, sin 2FA | 10, 31 | Aprobado. Matriz fina por recurso pendiente |
| Institucional sin precios | 01, 04, 31 | Aprobado |
| Design con precios | 06, 31 | Aprobado como regla. Datos pendientes |
| Renders por combinación | 04, 31 | Aprobado. Entrega pendiente |
| Colores globales con disponibilidad por producto | 03, 31 | Aprobado. Disponibilidad pendiente |
| Combinaciones inválidas solo consultables | 04, 31 | Aprobado. Matriz de validez pendiente (G1) |
| Carrito múltiple, copia al cliente, aviso y panel | 06, 31 | Aprobado. Destinatarios pendientes |
| Transferencia o Mercado Pago con importe del servidor | 06, 22, 31 | Aprobado. API a utilizar pendiente |
| Comprobantes privados en R2 | 15, 28, 31 | Aprobado. Límite de 10 MB y retención son propuesta |
| CSV/PDF de solicitudes | 09, 22, 31 | Aprobado |
| Borrador/publicado/archivado, preview y auditoría | 09, 31 | Aprobado |
| Noticias y proyectos con categorías | 03, 31 | Aprobado. El origen de las noticias está en conflicto (C07) |
| Google Business y Meta | 03, 28, 31 | Aprobado, sujeto a permisos de las cuentas |
| Modelo de datos híbrido relacional/JSONB | 05, 31 | Propuesta. Bloqueado por G1 y G3 |
| Contratos de API | 08, 22 | Propuesta. Bloqueado por G3 |
| Tokens, tipografías y wireframes | 11, 24, 26, 29 | Propuesta. Bloqueado por G3 |
| SSR con caché y purga | 28, 31 | Propuesta |
| Outbox y token de reanudación | 22, 28, 31 | Propuesta |
| RPO 24 h / RTO 4 h | 28, 31 | Propuesta |
| Staging aislado en Coolify | 14, 31 | Aprobado, sin autorización de ejecución todavía |
| CI sin consumo de proveedores | 14, 16, 31 | Aprobado |
| Cobertura selectiva, sin 90% obligatorio | CLAUDE, 16, 27 | Aprobado |

## 5. Contradicciones

| ID | Contradicción | Tratamiento |
|---|---|---|
| C01 | `README.md` y `docs/14` piden repositorio privado; el remoto es público | Decisión D01. No se hace push |
| C02 | «Producción vieja intacta» (31) y staging en el mismo VPS dedicado (14). La producción actual ya corre ahí | Decisión D02 antes de F01-03 |
| C03 | `docs/02` y `docs/28` usan 101/85 como inventario total. 101 es solo institucional | La extracción informa ambos catálogos por separado |
| C04 | `docs/02` marca Muebles como pendiente. Tiene 10 fichas, con los mismos slugs que fichas de Design | Decisión D04. No se fusionan |
| C05 | Design «con precios» (01, 31) y ningún precio publicado. A la inversa, la ficha institucional `linea-6000open-bolt` tiene 20000 ARS en los datos públicos del buscador, sin mostrarlo en pantalla | Design queda con `priceRaw` en null. El valor oculto se registró como evidencia, no como precio vigente. Decisión D03 |
| C06 | Logística integrada sin cerrar (31) y entrega manual (01), mientras el sitio y las redes comunican envíos a todo el país y 3 y 6 cuotas sin interés | Confirmar si es una condición vigente antes del checkout |
| C07 | Noticias editables y categorizadas (03, 31); el sitio solo muestra publicaciones de redes | Decidir qué se migra como noticia. No bloquea F00 |
| C08 | `docs/22` cita la recomendación de Orders; `docs/31` pide no asumirla | Verificar en documentación oficial al iniciar F10 |
| C09 | `docs/20` dice que los wireframes siguen pendientes y luego que existen | Vale la actualización: existe baja fidelidad sin aprobar |
| C10 | `docs/30` contiene enlaces `docs/...` relativos a la raíz, rotos desde su carpeta | Cosmético. No se modificó |
| C11 | Las instrucciones globales del usuario piden 90% de cobertura; el proyecto no | Prevalece el proyecto |
| C12 | `docs/21` (pregunta 2) sugería Compose con GitHub Actions; `docs/31` aprueba Coolify | Prevalece 31. Compose queda para desarrollo local |
| C13 | Las fichas Design muestran un bloque fijo de «cuatro acabados» que no coincide con las combinaciones publicadas (por ejemplo, Blanco arena) | Se trata como texto de plantilla, no como variantes confirmadas |

## 6. Contraste de las 62 preguntas

R = respondida en el registro vigente. P = respondida en parte. A = abierta. No se completaron respuestas ausentes.

| N.º | Tema | Estado | Situación |
|---|---|---|---|
| 1 | VPS | P | Vultr 4 vCPU/8 GB en el registro. Faltan disco, SO confirmado y convivencia (C02) |
| 2 | Despliegue | R | Coolify con Docker desde Git |
| 3 | Stack | R | Definido en AGENTS.md |
| 4 | Imágenes y PDF | P | Cloudinary para multimedia y R2 privado para comprobantes. Falta el destino de los PDF públicos |
| 5 | Servicios contratados | P | Cloudflare y correo observados. Falta un inventario confirmado |
| 6 | Titularidad del repo | P | Existe en la organización AluplastSRL. Falta confirmar titularidad y visibilidad (C01) |
| 7 | Origen de productos | P | Sin CMS ni base confirmados. Hay sitio público y caché local de API |
| 8 | Cantidad de productos | R | 101 fichas institucionales y 15 de Design, verificadas en F00 |
| 9 | Jerarquía | P | Dos niveles observados y clasificación múltiple. Falta validación comercial |
| 10 | Atributos | P | Atributos tipados propuestos. Definición tras G1 |
| 11 | Precios visibles | R | Institucional sin precios, Design con precios |
| 12 | Filtros | A | Se proponen con evidencia del inventario |
| 13 | Colores globales | R | Globales con disponibilidad por producto |
| 14 | NET y SOFT | R | Son líneas |
| 15 | Previsualización | R | Cambio entre renders existentes, sin 3D |
| 16 | Renders de variantes | P | El cliente los entrega. No recibidos |
| 17 | Variantes elegibles | P | Estructura y tela observadas en NET. Matriz sin validar |
| 18 | Varias piezas | R | Carrito múltiple |
| 19 | Combinación inexistente | R | No comprable, sí consultable |
| 20 | Instrucciones de armado | P | PDF o video. Falta el alcance por producto o línea |
| 21 | Datos solicitados | P | Personales y de empresa. Falta definir obligatorios |
| 22 | Destinatarios | A | Sin definir |
| 23 | Copia al cliente | R | Sí |
| 24 | Correo transaccional | R | Brevo. Falta el dominio remitente |
| 25 | Flujo compartido | R | Base común con reglas por sitio |
| 26 | Exportación | R | CSV y PDF |
| 27 | WhatsApp | P | Por sucursal con mensajes. Faltan números confirmados |
| 28 | Roles | R | admin, user y comercial |
| 29 | Alta de usuarios | R | Por admin, con invitación |
| 30 | Borradores | R | Tres estados y preview |
| 31 | Historial | R | Auditoría de acciones |
| 32 | Editor de páginas | R | Campos por plantilla |
| 33 | Biblioteca multimedia | R | No incluida |
| 34 | Publicación | R | Directa |
| 35 | Leffler-Dietz | P | Estética, hero y fotografía. Falta validación visual |
| 36 | Alucraft | P | Estilo, catálogo y presentación. Falta validación visual |
| 37 | Identidad oficial | A | Activos no recibidos |
| 38 | Identidad de Design | P | Dirección editorial propia. Falta aprobación |
| 39 | Fotos y renders | A | Material original no recibido |
| 40 | Animación | P | Discretas, scroll y galerías. Falta aprobación |
| 41 | Wireframes primero | R | Sí |
| 42 | Secciones actuales | R | Se conservan. Servicios pasa a Nosotros |
| 43 | Asociados | P | Sin ficha propia. Falta definir qué son y sus enlaces |
| 44 | Página por sucursal | R | Sí |
| 45 | Categorías de noticias y proyectos | R | Sí. Ver C07 |
| 46 | Textos finales | A | Responsable sin definir |
| 47 | Idioma | R | Español únicamente |
| 48 | Search Console y Analytics | A | Acceso sin confirmar |
| 49 | Perfiles de Google | A | Sin listado |
| 50 | Redes de Meta | R | Facebook e Instagram |
| 51 | Selección de publicaciones | R | Manual y automática, sujeta a permisos |
| 52 | Administrador de cuentas | P | Cuentas del cliente. Falta el responsable |
| 53 | Autenticación | R | Better Auth, sin 2FA |
| 54 | Monitoreo | P | Sentry. Falta disponibilidad y cuenta |
| 55 | Backups | P | R2. Faltan retención y cuenta |
| 56 | Ambientes | R | Local, staging y producción |
| 57 | CI/CD | R | CI por PR, producción con aprobación |
| 58 | Implementación | R | La realiza Claude por etapas |
| 59 | Documentación | R | Markdown separado en el repositorio |
| 60 | Tareas ejecutables | R | `docs/25` |
| 61 | Cobertura | R | Selectiva, flujos críticos |
| 62 | Convenciones | R | `docs/27` y AGENTS.md |

## 7. Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Publicar documentación interna en un repositorio público | Exposición de infraestructura y contratos | Repositorio privado antes del primer push |
| Staging compite por recursos con el sitio en producción | Caída del sitio vigente | Confirmar capacidad y fijar límites antes de F01-03 |
| Formularios dependientes del proveedor anterior | Pérdida de consultas sin aviso | Verificar con el cliente la recepción actual. No se enviaron pruebas |
| Contenido congelado en el espejo | El inventario no refleja cambios posteriores al 15/12/2026 | Pedir al cliente las novedades desde esa fecha |
| Medios alojados en cuentas del proveedor anterior | Pérdida de originales | Registrar el origen y pedir originales al cliente |
| La API anterior mezcla datos de otras empresas | Importar datos ajenos | No consultar esa API ni usar su listado global de atributos |
| Teléfonos con formatos dispares | Botones de contacto incorrectos | Conservar el texto original y validar con el cliente |

## 8. Decisiones necesarias

| ID | Decisión | Recomendación | Bloquea |
|---|---|---|---|
| D01 | Visibilidad del repositorio | Pasarlo a privado | Primer push |
| D02 | Convivencia de staging y producción actual | Confirmar recursos y fijar límites por contenedor | F01-03 |
| D03 | Precios, moneda, impuestos y vigencia de Design | Lista del cliente por combinación | G1 |
| D04 | Muebles en el catálogo institucional | Ficha única en Design, enlazada desde institucional | G1 |
| D05 | Matriz de piezas y combinaciones de Design | Validarla sobre `variants.csv` | G1 |
| D06 | Vigencia de los dos borradores visibles | El cliente confirma si se publican | G1 |
| D07 | Uso de ramas y commits | Commit inicial de documentación y una rama por bloque | Versionado |

## 9. Tareas autorizadas y no autorizadas

| Autorizadas | No autorizadas |
|---|---|
| F00-01 y F00-02: extracción pública | F01-03: staging |
| F00-04: convenciones de Hospeda | F02 en adelante: esquema definitivo, permisos, catálogo |
| F01-01 y F01-02: bootstrap, CI y Docker locales | Diseño final y checkout |
| | Push, merge, DNS, correo, cuentas y contrataciones |

El prompt maestro condiciona las ramas a una autorización que todavía no existe. El trabajo queda en el árbol de `main`, sin commits.
