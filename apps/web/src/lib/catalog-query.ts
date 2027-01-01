import { type Facet, parseAttributeFilters, productPublicListQuerySchema } from '@repo/schemas';

const PAGE_SIZE = 24;
const ATTRIBUTE_PREFIX = 'attr.';

/** What the address of a catalog page asks for, with only what can be used. */
export interface CatalogQuery {
    readonly q: string | null;
    readonly line: string | null;
    readonly page: number;
    /** Values by the key of its filter, such as `attr.tipo-de-puerta`. */
    readonly attributes: Readonly<Record<string, readonly string[]>>;
}

/** Reads the address. A value that makes no sense is ignored, as if it was not there. */
export function readCatalogQuery({ params }: { readonly params: URLSearchParams }): CatalogQuery {
    const { shape } = productPublicListQuerySchema;
    const textOf = (name: 'q' | 'line') => {
        const parsed = shape[name].safeParse(params.get(name)?.trim() || undefined);
        return parsed.success ? (parsed.data ?? null) : null;
    };
    const page = shape.page.safeParse(params.get('page') ?? undefined);
    const keys = [...new Set(params.keys())].filter((key) => key.startsWith(ATTRIBUTE_PREFIX));
    return {
        q: textOf('q'),
        line: textOf('line'),
        page: page.success ? page.data : 1,
        attributes: Object.fromEntries(
            keys.flatMap((key) => {
                const values = [...new Set(params.getAll(key))].filter(
                    (value) => parseAttributeFilters({ query: { [key]: [value] } }).success
                );
                return values.length > 0 ? [[key, values]] : [];
            })
        )
    };
}

/** Parameters shared by the address of the page and the request to the API. */
function toParams({ query }: { readonly query: CatalogQuery }): URLSearchParams {
    const params = new URLSearchParams();
    if (query.q !== null) params.set('q', query.q);
    if (query.line !== null) params.set('line', query.line);
    for (const [key, values] of Object.entries(query.attributes)) {
        for (const value of values) params.append(key, value);
    }
    if (query.page > 1) params.set('page', String(query.page));
    return params;
}

/** Address of a catalog page with these filters. */
export function catalogHref({
    path,
    query
}: {
    readonly path: string;
    readonly query: CatalogQuery;
}): string {
    const params = toParams({ query }).toString();
    return params === '' ? path : `${path}?${params}`;
}

/** Request to the API for a page of products. */
export function productsPath({
    query,
    category
}: {
    readonly query: CatalogQuery;
    readonly category: string | null;
}): string {
    const params = toParams({ query });
    if (category !== null) params.set('category', category);
    params.set('pageSize', String(PAGE_SIZE));
    return `/products?${params}`;
}

/** Number of pages of a list. */
export const pagesOf = ({ total }: { readonly total: number }): number =>
    Math.max(1, Math.ceil(total / PAGE_SIZE));

/** Filter in use, with the address of the same page without it. */
export interface ActiveFilter {
    readonly name: string;
    readonly href: string;
}

/** Lists the filters in use. One that no product has shows the words of the address. */
export function activeFilters({
    path,
    query,
    facets
}: {
    readonly path: string;
    readonly query: CatalogQuery;
    readonly facets: readonly Facet[];
}): ActiveFilter[] {
    const nameOf = (key: string, value: string) =>
        facets.find((facet) => facet.key === key)?.values.find((item) => item.value === value)
            ?.name ?? value.replaceAll('-', ' ');
    const without = (changes: Partial<CatalogQuery>) =>
        catalogHref({ path, query: { ...query, page: 1, ...changes } });
    const filters: ActiveFilter[] = [];
    if (query.q !== null) filters.push({ name: `«${query.q}»`, href: without({ q: null }) });
    if (query.line !== null) {
        filters.push({ name: nameOf('line', query.line), href: without({ line: null }) });
    }
    for (const [key, values] of Object.entries(query.attributes)) {
        for (const value of values) {
            const others = values.filter((other) => other !== value);
            const attributes = { ...query.attributes, [key]: others };
            filters.push({ name: nameOf(key, value), href: without({ attributes }) });
        }
    }
    return filters;
}
