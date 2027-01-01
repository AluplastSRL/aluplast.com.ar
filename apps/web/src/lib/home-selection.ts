import type { CategoryPublicResponse, MediaPublic, ProjectPublicResponse } from '@repo/schemas';
import { topCategories } from './navigation.ts';

/** With fewer featured categories than this, the carousel shows all of them. */
const MIN_FEATURED = 3;
const MAX_PROJECTS = 9;

/** First picture of a list of files: a video has no still image to show. */
export const firstImage = (media: readonly MediaPublic[]): MediaPublic | null =>
    media.find(({ kind }) => kind === 'image') ?? null;

/** Top categories with products: the featured ones, or all of them if there are too few. */
export function selectCategories({
    categories
}: {
    readonly categories: readonly CategoryPublicResponse[];
}): CategoryPublicResponse[] {
    const top = topCategories(categories);
    const featured = top.filter(({ isFeatured }) => isFeatured);
    return featured.length >= MIN_FEATURED ? featured : top;
}

/** Projects with a picture, the featured ones first and without repeating any. */
export function selectProjects({
    featured,
    latest
}: {
    readonly featured: readonly ProjectPublicResponse[];
    readonly latest: readonly ProjectPublicResponse[];
}): ProjectPublicResponse[] {
    const byId = new Map([...featured, ...latest].map((project) => [project.id, project]));
    return [...byId.values()]
        .filter(({ media }) => firstImage(media) !== null)
        .slice(0, MAX_PROJECTS);
}
