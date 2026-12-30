# Extracción del catálogo legado

Herramienta manual y de solo lectura que inventaría `https://aluplast.com.ar`. No forma parte del build y se niega a ejecutarse con `CI` definido.

```bash
pnpm legacy:extract --dry-run          # lee el sitemap, no escribe
pnpm legacy:extract                    # recorrido completo, unos 90 segundos
pnpm legacy:extract --resume           # reutiliza las páginas guardadas
pnpm legacy:extract --limit 20 --output /tmp/prueba
```

Código de salida: `0` cobertura completa, `1` cobertura parcial o fallo, `2` ejecución en CI.

Con cobertura parcial, los manifests se escriben en `.legacy-cache/partial` y no reemplazan `data/legacy`, salvo que se indique `--output`. Si el sitio rechaza el acceso a los listados o el sitemap no sirve, la corrida termina sin escribir.

## Límites
- Solo solicita páginas de `aluplast.com.ar`, con dos conexiones y 400 ms entre inicios.
- Respeta `robots.txt`, espera ante 429 y 5xx, y se detiene ante 401, 403 o un desafío.
- No envía formularios, no consulta la API del proveedor anterior y no descarga medios.

## Datos
- `.legacy-cache/`: respuestas originales y punto de reanudación. Ignorado por Git.
- `data/legacy/`: manifests validados con Zod e informe.
- `products.raw.jsonl` conserva los valores publicados. `products.normalized.jsonl` es una propuesta para revisión.
- Un valor desconocido es `null`. Una medida ambigua queda como `unparsed` con su texto original.

## Pruebas
`pnpm --filter @repo/legacy-catalog test` usa fixtures locales, sin red.
