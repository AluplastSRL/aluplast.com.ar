import {
    type CategoryPublicResponse,
    type FaqPublicResponse,
    faqPublicListResponseSchema,
    type MediaPublic,
    type NewsItemPublicResponse,
    newsItemPublicListResponseSchema,
    type PartnerPublicResponse,
    type ProjectPublicResponse,
    partnerPublicListResponseSchema,
    productPublicListResponseSchema,
    projectPublicListResponseSchema,
    type ReviewPublicResponse,
    reviewPublicListResponseSchema
} from '@repo/schemas';
import { readSite } from './api.ts';
import { selectCategories, selectProjects } from './home-selection.ts';

const MAX_REVIEWS = 3;

export interface HomeCategory {
    readonly category: CategoryPublicResponse;
    readonly cover: MediaPublic | null;
    readonly children: readonly string[];
}

export interface HomeData {
    readonly categories: readonly HomeCategory[];
    readonly projects: readonly ProjectPublicResponse[];
    readonly reviews: readonly ReviewPublicResponse[];
    readonly news: readonly NewsItemPublicResponse[];
    readonly faqs: readonly FaqPublicResponse[];
    readonly partners: readonly PartnerPublicResponse[];
}

/** Cover of a category or, while nobody loads one, the picture of one of its products. */
async function coverOf(category: CategoryPublicResponse): Promise<MediaPublic | null> {
    if (category.cover !== null) return category.cover;
    const products = await readSite({
        path: `/products?category=${category.slug}&pageSize=6`,
        schema: productPublicListResponseSchema
    });
    return products?.items.find(({ cover }) => cover?.kind === 'image')?.cover ?? null;
}

/** Loads the sections of the home. One without content comes empty and is not shown. */
export async function loadHome({
    categories
}: {
    readonly categories: readonly CategoryPublicResponse[];
}): Promise<HomeData> {
    const projectsAt = (query: string) =>
        readSite({ path: `/projects?${query}`, schema: projectPublicListResponseSchema });
    const [cards, featured, latest, reviews, news, faqs, partners] = await Promise.all([
        Promise.all(
            selectCategories({ categories }).map(async (category) => ({
                category,
                cover: await coverOf(category),
                children: categories
                    .filter(({ parentId }) => parentId === category.id)
                    .map(({ name }) => name)
            }))
        ),
        projectsAt('featured=true&pageSize=9'),
        projectsAt('pageSize=12'),
        readSite({ path: '/reviews', schema: reviewPublicListResponseSchema }),
        readSite({ path: '/news?pageSize=4', schema: newsItemPublicListResponseSchema }),
        readSite({ path: '/faqs', schema: faqPublicListResponseSchema }),
        readSite({ path: '/partners', schema: partnerPublicListResponseSchema })
    ]);
    return {
        categories: cards,
        projects: selectProjects({
            featured: featured?.items ?? [],
            latest: latest?.items ?? []
        }),
        reviews: (reviews?.items ?? []).filter(({ text }) => text !== null).slice(0, MAX_REVIEWS),
        news: news?.items ?? [],
        faqs: faqs?.items ?? [],
        partners: partners?.items ?? []
    };
}
