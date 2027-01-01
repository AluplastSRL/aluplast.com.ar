import {
    type BranchPublicResponse,
    branchPublicListResponseSchema,
    type CategoryPublicResponse,
    categoryPublicListResponseSchema,
    type MediaPublic,
    type SiteContentsPublicResponse,
    siteContentsPublicResponseSchema
} from '@repo/schemas';
import { readSite } from './api.ts';

/** What every page shows: fixed blocks, categories of the menu and branches. */
export interface SiteData {
    readonly contents: SiteContentsPublicResponse['contents'];
    readonly media: readonly MediaPublic[];
    readonly categories: readonly CategoryPublicResponse[];
    readonly branches: readonly BranchPublicResponse[];
    /** False if the API did not answer: the page is incomplete and must not be indexed. */
    readonly isAvailable: boolean;
    /** False if anything of the above is missing: what there is can be shown, with a 503. */
    readonly isComplete: boolean;
}

/** Loads what every page of the site needs. */
export async function loadSite(): Promise<SiteData> {
    const [contents, categories, branches] = await Promise.all([
        readSite({ path: '/contents', schema: siteContentsPublicResponseSchema }),
        readSite({ path: '/categories', schema: categoryPublicListResponseSchema }),
        readSite({ path: '/branches', schema: branchPublicListResponseSchema })
    ]);
    return {
        contents: contents?.contents ?? {},
        media: contents?.media ?? [],
        categories: categories?.items ?? [],
        branches: branches?.items ?? [],
        isAvailable: contents !== null && categories !== null,
        isComplete: contents !== null && categories !== null && branches !== null
    };
}

/** File used by a fixed block, or `null`. */
export function findMedia({
    media,
    id
}: {
    readonly media: readonly MediaPublic[];
    readonly id: string | null | undefined;
}): MediaPublic | null {
    return media.find((file) => file.id === id) ?? null;
}
