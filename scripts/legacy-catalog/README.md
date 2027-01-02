# Catálogo legado

Dos comandos manuales: `legacy:extract` inventaría el sitio anterior y `legacy:load` carga ese inventario en una API local o de pruebas.

## Extracción

Herramienta manual y de solo lectura que inventaría `https://aluplast.com.ar`. No forma parte del build y se niega a ejecutarse con `CI` definido.

```bash
pnpm legacy:extract --dry-run          # lee el sitemap, no escribe
pnpm legacy:extract                    # recorrido completo, unos 90 segundos
pnpm legacy:extract --resume           # reutiliza las páginas guardadas
pnpm legacy:extract --limit 20 --output /tmp/prueba
```

Código de salida: `0` cobertura completa, `1` cobertura parcial o fallo, `2` ejecución en CI.

Con cobertura parcial, los manifests se escriben en `.legacy-cache/partial` y no reemplazan `data/legacy`, salvo que se indique `--output`. Si el sitio rechaza el acceso a los listados o el sitemap no sirve, la corrida termina sin escribir.

### Límites
- Solo solicita páginas de `aluplast.com.ar`, con dos conexiones y 400 ms entre inicios.
- Respeta `robots.txt`, espera ante 429 y 5xx, y se detiene ante 401, 403 o un desafío.
- No envía formularios, no consulta la API del proveedor anterior y no descarga medios.

### Datos
- `.legacy-cache/`: respuestas originales y punto de reanudación. Ignorado por Git.
- `data/legacy/`: manifests validados con Zod e informe.
- `products.raw.jsonl` conserva los valores publicados. `products.normalized.jsonl` es una propuesta para revisión.
- Un valor desconocido es `null`. Una medida ambigua queda como `unparsed` con su texto original.

## Carga de prueba

Carga en el panel los datos de `data/legacy` y un usuario de prueba de cada rol. Todo pasa por la API, igual que si se cargara a mano. **Es solo para probar: no reemplaza la validación del cliente y no se usa en producción.**

```bash
pnpm db:start && pnpm db:migrate
pnpm admin:create                      # solo la primera vez
pnpm dev                               # en otra terminal
pnpm legacy:load                       # pide el correo y la contraseña de ese administrador
pnpm legacy:load --skip-files          # solo los textos, sin fotos ni documentos
pnpm legacy:load --api https://api.staging.ejemplo.com
```

- **Destino:** solo acepta esta máquina o una dirección con `https` y una parte que diga que es de pruebas (`staging`, `stg`, `test`, `testing`, `qa`, `dev` o `pruebas`), sin contar el dominio. No hay opción para saltearlo. Tampoco corre con `CI` definido.
- **Dirección local:** usar `localhost`, como en `API_URL`, y no `127.0.0.1`.
- **Archivos:** la primera vez descarga del sitio anterior unos 700 archivos, 350 MB estimados, de a uno cada 400 ms. Quedan en `.legacy-cache/files` y las corridas siguientes no los piden de nuevo.
- **Repetir:** agrega lo que falta, incluidas las fotos que antes fallaron y la descripción de las que no la tienen. No cambia los textos editados en el panel ni devuelve lo que está archivado o en la papelera.
- **Descripción de las fotos:** el sitio anterior no la publica. Se usa el nombre de lo que muestran, para reemplazarla después por una mejor.
- **Sitios de líneas y colores:** según dónde los publica el sitio anterior. Solo se asignan al crearlos.
- **Líneas y colores de puertas y ventanas** (`opening-choices.ts`): las líneas se leen de lo publicado en cada producto. Si no nombra ninguna, se suponen Gamma, Mónaco y Mediterránea. Los 16 colores de estructura van en todas. Es un supuesto a confirmar (`docs/36`). Una puerta o ventana ya cargada sin colores ni combinaciones se completa, también si alguien se los quitó a propósito. Si tiene algún color, o una línea que no es de las previstas, no se toca.
- **Cuidado con los borradores:** una carga interrumpida los deja a medias, así que la siguiente publica los que tengan la misma dirección que algo del sitio anterior. Para ocultar algo, archivarlo.
- **Galerías vacías:** si a algo se le quitan todas las imágenes, la próxima corrida las vuelve a poner.
- **Base:** conviene una sin los datos ficticios de `pnpm db:seed`, para no mezclarlos.
- **Código de salida:** `0` todo cargado, `1` algo falló (el detalle queda en pantalla), `2` ejecución en CI.

### Usuarios de prueba

| Rol | Correo |
|---|---|
| Administración | `prueba-admin@example.com` |
| Contenidos | `prueba-user@example.com` |
| Comercial | `prueba-comercial@example.com` |

En una API local la contraseña es `Password123!`. Fuera de esta máquina no hay valor por defecto: definir `LEGACY_LOAD_USERS_PASSWORD`, que tiene que cumplir las reglas del panel y no puede ser esa, que es pública. La carga no cambia la contraseña de un usuario de prueba que ya existe. El administrador también se puede indicar con `LEGACY_LOAD_EMAIL` y `LEGACY_LOAD_PASSWORD`, sin escribirlos en ningún archivo versionado.

### Qué no se carga

- **Precios:** el único del sitio anterior no está confirmado.
- **Combinaciones deducidas del nombre de una foto:** solo las diez publicadas, y como «a consultar».
- **Redirecciones:** dependen de Search Console. La dirección anterior queda anotada en cada publicación.
- **Imágenes de las novedades:** son de Facebook y sus direcciones vencieron. Se suben en el panel, en cada publicación.
- **Archivos en otros sitios:** un PDF y un video.
- **Textos de las categorías:** varios están repetidos o equivocados en el sitio anterior.

Los productos repetidos entre los dos catálogos quedan separados, y los dos que estaban en borrador siguen en borrador.

### Dónde se cambia

| Archivo de `src/load` | Contenido |
|---|---|
| `plan-catalog.ts`, `plan-content.ts` | De los datos extraídos a lo que recibe la API. Sin red |
| `load-catalog.ts`, `load-content.ts`, `users.ts` | Creación y publicación |
| `complete-files.ts` | Fotos de lo que se cargó sin ellas |
| `api.ts`, `files.ts` | Sesión, esperas ante el límite, descarga y subida |
| `target.ts` | Direcciones permitidas |

## Pruebas
`pnpm --filter @repo/legacy-catalog test` usa fixtures locales, sin red. La carga completa se prueba contra la API en `apps/api/test/legacy-load.integration.test.ts`, con archivos simulados.
