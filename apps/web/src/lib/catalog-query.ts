import {
    type Facet,
    FINISH_KINDS,
    type PRODUCT_PUBLIC_SORTS,
    parseAttributeFilters,
    productPublicListQuerySchema
} from '@repo/schemas';

const PAGE_SIZE = 24;
const ATTRIBUTE_PREFIX = 'attr.';
/** Filters that every product can have. The attributes go after them. */
const FIXED_FILTERS = ['line', ...FINISH_KINDS] as const;

export type CatalogSort = (typeof PRODUCT_PUBLIC_SORTS)[number];

/** Orders that a visitor can choose. The first one is the usual and is not in the address. */
export const SORT_OPTIONS = [
    { value: 'position', name: 'Recomendados' },
    { value: 'name', name: 'Nombre, A a Z' },
    { value: '-name', name: 'Nombre, Z a A' }
] as const satisfies readonly { readonly value: CatalogSort; readonly name: string }[];

/** What the address of a catalog page asks for, with only what can be used. */
export interface CatalogQuery {
    readonly q: string | null;
    readonly sort: CatalogSort;
    readonly page: number;
    /** Values by the key of its filter, such as `line` or `attr.tipo-de-puerta`. */
    readonly filters: Readonly<Record<string, readonly string[]>>;
}

/** Reads the address. A value that makes no sense is ignored, as if it was not there. */
export function readCatalogQuery({ params }: { readonly params: URLSearchParams }): CatalogQuery {
    const { shape } = productPublicListQuerySchema;
    const q = shape.q.safeParse(params.get('q')?.trim() || undefined);
    const page = shape.page.safeParse(params.get('page') ?? undefined);
    const sort = SORT_OPTIONS.find(({ value }) => value === params.get('sort'));
    const accepts = (key: string, value: string): boolean => {
        const fixed = FIXED_FILTERS.find((name) => name === key);
        return fixed === undefined
            ? parseAttributeFilters({ query: { [key]: [value] } }).success
            : shape[fixed].safeParse(value).success;
    };
    const attributes = [...new Set(params.keys())].filter((key) =>
        key.startsWith(ATTRIBUTE_PREFIX)
    );
    return {
        q: q.success ? (q.data ?? null) : null,
        sort: sort?.value ?? 'position',
        page: page.success ? page.data : 1,
        filters: Object.fromEntries(
            [...FIXED_FILTERS, ...attributes].flatMap((key) => {
                const values = [...new Set(params.getAll(key))]
                    .filter((value) => value !== '' && accepts(key, value))
                    .slice(0, 20);
                return values.length > 0 ? [[key, values]] : [];
            })
        )
    };
}

/** Parameters shared by the address of the page and the request to the API. */
function toParams({ query }: { readonly query: CatalogQuery }): URLSearchParams {
    const params = new URLSearchParams();
    if (query.q !== null) params.set('q', query.q);
    for (const [key, values] of Object.entries(query.filters)) {
        for (const value of values) params.append(key, value);
    }
    if (query.sort !== 'position') params.set('sort', query.sort);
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

/** The same page as it opens, without anything chosen by the visitor. */
export const EMPTY_QUERY: CatalogQuery = { q: null, sort: 'position', page: 1, filters: {} };

/** Whether the visitor asked for only some of the products. */
export const isNarrowed = ({ query }: { readonly query: CatalogQuery }): boolean =>
    query.q !== null || Object.keys(query.filters).length > 0;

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
    const active: ActiveFilter[] = [];
    if (query.q !== null) active.push({ name: `«${query.q}»`, href: without({ q: null }) });
    for (const [key, values] of Object.entries(query.filters)) {
        for (const value of values) {
            const others = values.filter((other) => other !== value);
            active.push({
                name: nameOf(key, value),
                href: without({ filters: { ...query.filters, [key]: others } })
            });
        }
    }
    return active;
}
