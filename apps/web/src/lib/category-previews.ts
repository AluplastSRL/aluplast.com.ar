import {
    type CategoryPublicResponse,
    type MediaPublic,
    type ProductCard,
    productPublicListResponseSchema
} from '@repo/schemas';
import { readSite } from './api.ts';

/** Category with its photo and its first products. */
export interface CategoryPreview {
    readonly category: CategoryPublicResponse;
    readonly cover: MediaPublic | null;
    readonly products: readonly ProductCard[];
}

/** First products of a category. They also give the photo of one that has none loaded. */
export async function loadCategoryPreview({
    category
}: {
    readonly category: CategoryPublicResponse;
}): Promise<CategoryPreview> {
    const list = await readSite({
        path: `/products?category=${category.slug}&pageSize=6`,
        schema: productPublicListResponseSchema
    });
    const products = list?.items ?? [];
    const cover =
        category.cover ?? products.find((item) => item.cover?.kind === 'image')?.cover ?? null;
    return { category, cover, products };
}
