import {
    type CategoryPublicResponse,
    type ProductCard,
    type ProductPublicResponse,
    type ProductRelationKind,
    productPublicListResponseSchema,
    productPublicResponseSchema
} from '@repo/schemas';
import { readSite, requestSite, type SiteAnswer } from './api.ts';

const MAX_SIMILAR = 4;
const RELATION_TITLES: Readonly<Record<ProductRelationKind, string>> = {
    recommended: 'Productos recomendados',
    complementary: 'Productos complementarios',
    compatible: 'Productos compatibles'
};

/** Loads a published product. */
export function loadProduct({
    slug
}: {
    readonly slug: string;
}): Promise<SiteAnswer<ProductPublicResponse>> {
    return requestSite({
        path: `/products/${encodeURIComponent(slug)}`,
        schema: productPublicResponseSchema
    });
}

/** First category of a product, which gives its route and its similar products. */
export function mainCategory({
    product,
    categories
}: {
    readonly product: Pick<ProductPublicResponse, 'categories'>;
    readonly categories: readonly CategoryPublicResponse[];
}): CategoryPublicResponse | null {
    const [main] = product.categories;
    return categories.find(({ id }) => id === main?.id) ?? null;
}

export interface ProductSuggestions {
    readonly title: string;
    readonly products: readonly ProductCard[];
    /** Category that has all of them, if they are not chosen one by one. */
    readonly category: CategoryPublicResponse | null;
}

/** Products related in the panel or, while nobody relates any, others of the same category. */
export async function loadSuggestions({
    product,
    category
}: {
    readonly product: Pick<ProductPublicResponse, 'id' | 'related'>;
    readonly category: CategoryPublicResponse | null;
}): Promise<ProductSuggestions[]> {
    if (product.related.length > 0) {
        return (Object.keys(RELATION_TITLES) as ProductRelationKind[])
            .map((kind) => ({
                title: RELATION_TITLES[kind],
                category: null,
                products: product.related.flatMap((item) =>
                    item.kind === kind ? [item.product] : []
                )
            }))
            .filter(({ products }) => products.length > 0);
    }
    if (category === null) return [];
    const list = await readSite({
        path: `/products?category=${category.slug}&pageSize=${MAX_SIMILAR + 1}`,
        schema: productPublicListResponseSchema
    });
    const products = (list?.items ?? []).filter(({ id }) => id !== product.id);
    return products.length > 0
        ? [
              {
                  title: `Más en ${category.name}`,
                  products: products.slice(0, MAX_SIMILAR),
                  category
              }
          ]
        : [];
}
