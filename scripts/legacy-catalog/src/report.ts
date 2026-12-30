import type { Manifests } from './assemble.ts';
import type { CrawlResult } from './crawl.ts';
import type { Listing } from './listings.ts';

/** Everything the report and the coverage check need. */
export interface ReportInput {
    readonly crawl: CrawlResult;
    readonly manifests: Manifests;
    readonly listings: readonly Listing[];
}

const countBy = (values: readonly string[]): [string, number][] => {
    const counts = new Map<string, number>();
    for (const value of values) {
        counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};

const table = (
    header: readonly string[],
    rows: readonly (readonly (string | number | null)[])[]
): string =>
    [
        `| ${header.join(' | ')} |`,
        `|${header.map(() => '---').join('|')}|`,
        ...rows.map((row) => `| ${row.map((cell) => cell ?? 'sin dato').join(' | ')} |`)
    ].join('\n');

const list = (values: readonly string[]): string =>
    values.length === 0 ? 'Ninguna.' : values.map((value) => `- ${value}`).join('\n');

/** Reasons why a run cannot be considered complete. Empty means full coverage. */
export const findCoverageGaps = ({ crawl, manifests, listings }: ReportInput): string[] => {
    const fetched = new Set(crawl.pages.map(({ url }) => url));
    const missingSitemap = [...crawl.sitemapUrls].filter((url) => !fetched.has(url)).length;
    const mismatches = manifests.categories.filter(
        ({ listed, shownOnPage, extracted }) =>
            listed !== extracted || (shownOnPage !== null && shownOnPage !== listed)
    );
    const names = mismatches.map(({ catalog, category }) => `${catalog}/${category}`).join(', ');
    const checks: readonly (readonly [boolean, string])[] = [
        [crawl.blocked, 'El sitio rechazó el acceso y el recorrido se detuvo.'],
        [crawl.pending.length > 0, `${crawl.pending.length} URLs quedaron sin visitar.`],
        [missingSitemap > 0, `${missingSitemap} URLs del sitemap no se obtuvieron.`],
        [listings.length === 0, 'No se pudieron leer los listados publicados.'],
        [mismatches.length > 0, `Recuentos distintos en: ${names}.`],
        [
            manifests.errors.length > 0,
            `${manifests.errors.length} errores registrados en errors.jsonl.`
        ]
    ];
    return checks.filter(([failed]) => failed).map(([, message]) => message);
};

/** Renders the human review report. */
export const renderReport = (input: ReportInput & { readonly generatedAt: string }): string => {
    const { crawl, manifests, listings, generatedAt } = input;
    const { urls, products, content, assets, variants, categories, errors } = manifests;
    const gaps = findCoverageGaps(input);
    const fetchedSitemap = urls.filter(({ inSitemap }) => inSitemap).length;
    const dates = urls.map(({ fetchedAt }) => fetchedAt).sort();
    const withIssue = (issue: string): string[] =>
        products.filter(({ issues }) => issues.includes(issue)).map(({ sourceUrl }) => sourceUrl);
    const repeated = withIssue('slug_repeated_in_other_catalog').length / 2;
    const having = (test: (product: (typeof products)[number]) => boolean): string =>
        `${products.filter(test).length} de ${products.length}`;
    const perCatalog = (['institutional', 'design'] as const).map((catalog) => [
        catalog,
        listings.find((l) => l.catalog === catalog && l.category === null)?.items.length ?? null,
        products.filter((product) => product.catalog === catalog).length
    ]);

    return `# Informe de extracción del sitio legado

Generado: ${generatedAt}. Páginas obtenidas entre ${dates[0] ?? 'sin dato'} y ${dates.at(-1) ?? 'sin dato'}.

## Cobertura

Estado: **${gaps.length === 0 ? 'completa respecto del sitemap, los enlaces y los listados publicados' : 'parcial'}**.

${gaps.length === 0 ? 'Sin faltantes detectados.' : list(gaps)}

${table(
    ['Medida', 'Obtenido', 'Denominador'],
    [
        ['URLs del sitemap', fetchedSitemap, crawl.sitemapUrls.size],
        ['URLs únicas visitadas', urls.length, urls.length + crawl.pending.length],
        ['URLs fuera del sitemap', urls.length - fetchedSitemap, 'no aplica'],
        ['Alias', urls.filter(({ aliasOf }) => aliasOf !== null).length, 'no aplica'],
        ['Errores', errors.length, 'no aplica']
    ]
)}

El sitio publicado es una copia estática. El inventario refleja esa copia, no cambios posteriores del cliente.

## Productos por catálogo

${table(['Catálogo', 'Listados', 'Fichas extraídas'], perCatalog)}

La cifra previa de 101 se usa solo como referencia. ${repeated} fichas de Design repiten el slug de una ficha institucional. No se fusionaron.

## Productos por categoría

«Listado» es el listado completo publicado, «Página» es el número visible en la página de la categoría y «Fichas» son las fichas extraídas que declaran la categoría. Una ficha puede pertenecer a varias.

${table(
    ['Catálogo', 'Categoría', 'Superior', 'Listado', 'Página', 'Fichas'],
    categories.map((c) => [
        c.catalog,
        c.category,
        c.parent ?? '(raíz)',
        c.listed,
        c.shownOnPage,
        c.extracted
    ])
)}

## Contenido

${table(['Tipo', 'Registros'], countBy(content.map(({ type }) => type)))}

Las noticias son publicaciones de redes sociales. Los asociados solo tienen logotipo, sin nombre ni enlace. Los datos internos de clientes presentes en el código de los proyectos no se copiaron.

Observaciones: ${
        countBy(content.flatMap(({ type, issues }) => issues.map((issue) => `${type}: ${issue}`)))
            .map(([issue, count]) => `${issue} (${count})`)
            .join(', ') || 'ninguna'
    }.

## Recursos

${table(['Tipo', 'URLs únicas'], countBy(assets.map(({ type }) => type)))}

Se registraron las direcciones. No se descargaron ni se comprobó que respondan.

## Matriz de Design

${table(['Evidencia', 'Filas'], countBy(variants.map(({ evidence }) => String(evidence))))}

- \`published_listing\`: combinación publicada como ficha. El título no indica a qué pieza corresponde.
- \`image_filename\`: indicio tomado del nombre de una imagen. No confirma una combinación comercial.

Ninguna fila tiene precio. Todas requieren revisión del cliente y no se generaron cruces de opciones.

## Precios

${table(
    ['Ficha', 'Valor literal'],
    products.filter(({ priceRaw }) => priceRaw !== null).map((p) => [p.sourceUrl, p.priceRaw])
)}

Los valores de esta tabla solo figuran en los datos del buscador, no en la ficha visible. No deben tomarse como precios vigentes.

## Observaciones por ficha

${table(['Observación', 'Fichas'], countBy(products.flatMap(({ issues }) => issues)))}

Fichas visibles cuyo estado no es «Publicado»:

${list(withIssue('legacy_state_not_published'))}

Fichas con textos de modelo repetidos:

${list(withIssue('repeated_model_text'))}

## Filtros propuestos

Propuesta por evidencia. No se habilitó ninguno.

${table(
    ['Filtro candidato', 'Fichas con dato', 'Comentario'],
    [
        ['Categoría', having((p) => p.categories.length > 0), 'Disponible en origen'],
        ['Línea', having((p) => p.line !== null), 'Leída del título o la categoría'],
        ['Medidas', having((p) => p.specifications.length > 0), 'Requiere unificar unidades'],
        ['Modelo', having((p) => p.models.length > 0), 'Hay modelos sin código'],
        ['Terminación u opción', having((p) => p.options.length > 0), 'Cobertura baja'],
        ['Con documentos', having((p) => p.documentUrls.length > 0), 'Más útil como indicador']
    ]
)}

Material, apertura y accionamiento solo aparecen en textos libres. Necesitan carga manual antes de usarse como filtro.

## Revisión humana (G1)

1. Confirmar las fichas repetidas entre catálogos.
2. Completar pieza, tela y precio en \`variants.csv\`.
3. Resolver los modelos sin código y los textos repetidos.
4. Decidir sobre las fichas en borrador.
5. Definir rutas nuevas para completar \`redirects.csv\`.
`;
};
