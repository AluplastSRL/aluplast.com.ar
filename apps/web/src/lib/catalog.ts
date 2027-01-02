import {
    type CategoryPublicResponse,
    type Facet,
    type ProductPublicListResponse,
    productPublicListResponseSchema
} from '@repo/schemas';
import { markUnavailable, requestSite } from './api.ts';
import {
    type CatalogQuery,
    EMPTY_QUERY,
    isNarrowed,
    productsPath,
    readCatalogQuery
} from './catalog-query.ts';

/** What a catalog page shows, or the address where the visitor has to go instead. */
export type CatalogResult =
    | { readonly redirectTo: string }
    | {
          readonly list: ProductPublicListResponse | null;
          readonly query: CatalogQuery;
          /** Filters of the whole category, before choosing any. */
          readonly facets: readonly Facet[];
      };

/** Loads the products that the address asks for. Without an answer of the API, `list` is null. */
export async function loadCatalog({
    url,
    category,
    response
}: {
    readonly url: URL;
    readonly category: CategoryPublicResponse | null;
    readonly response: { status?: number; readonly headers: Headers };
}): Promise<CatalogResult> {
    const query = readCatalogQuery({ params: url.searchParams });
    const ask = (asked: CatalogQuery) =>
        requestSite({
            path: productsPath({ query: asked, category: category?.slug ?? null }),
            schema: productPublicListResponseSchema
        });
    const [answer, whole] = await Promise.all([
        ask(query),
        category !== null && isNarrowed({ query }) ? ask(EMPTY_QUERY) : null
    ]);
    // A filter that this list does not have, or a page after the last one.
    if (answer.status === 'invalid' && url.search !== '') return { redirectTo: url.pathname };
    if (answer.status !== 'ok') {
        markUnavailable({ response });
        return { list: null, query, facets: [] };
    }
    const { items, total } = answer.data;
    if (items.length === 0 && total > 0) return { redirectTo: url.pathname };
    const { facets } = whole?.status === 'ok' ? whole.data : answer.data;
    return { list: answer.data, query, facets };
}
