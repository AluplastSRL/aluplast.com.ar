import {
    type BranchPublicResponse,
    defaultSeo,
    type MediaPublic,
    type NewsItemPublicResponse
} from '@repo/schemas';
import type { z } from 'zod';
import { markUnavailable, requestSite } from './api.ts';
import { NETWORK_NAMES } from './contact.ts';

/** Page of a list, or the address where the visitor has to go instead. */
export type ListResult<TList> =
    | { readonly redirectTo: string }
    | { readonly list: TList | null; readonly page: number; readonly pages: number };

interface PagedList {
    readonly items: readonly unknown[];
    readonly total: number;
}

/** Number of page in an address. Anything else is the first one. */
export function readPage({ params }: { readonly params: URLSearchParams }): number {
    const page = params.get('page') ?? '';
    return /^[1-9]\d{0,3}$/.test(page) ? Number(page) : 1;
}

/** Address of a page of a list: the first one has nothing to add. */
export const pageHref = ({ path, page }: { readonly path: string; readonly page: number }) =>
    page === 1 ? path : `${path}?page=${page}`;

/** Loads the page of a list that the address asks for. Without an answer, `list` is null. */
export async function loadList<TList extends PagedList>({
    url,
    path,
    pageSize,
    schema,
    response
}: {
    readonly url: URL;
    readonly path: string;
    readonly pageSize: number;
    readonly schema: z.ZodType<TList>;
    readonly response: { status?: number; readonly headers: Headers };
}): Promise<ListResult<TList>> {
    const page = readPage({ params: url.searchParams });
    const answer = await requestSite({
        path: `${path}?page=${page}&pageSize=${pageSize}`,
        schema
    });
    if (answer.status !== 'ok') {
        markUnavailable({ response });
        return { list: null, page, pages: 1 };
    }
    const { items, total } = answer.data;
    if (items.length === 0 && total > 0) return { redirectTo: url.pathname };
    return { list: answer.data, page, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Beginning of a text, without its format, for a card. */
export const excerptOf = (...texts: readonly (string | null)[]): string | null =>
    defaultSeo({ name: '', texts }).description;

/** Files of a gallery by how they are shown. */
export function splitGallery({ media }: { readonly media: readonly MediaPublic[] }): {
    readonly pictures: readonly MediaPublic[];
    readonly videos: readonly MediaPublic[];
} {
    return {
        pictures: media.filter(({ kind }) => kind === 'image'),
        videos: media.filter(({ kind }) => kind === 'video')
    };
}

/** Text of a post without its title, which the networks repeat at the beginning. */
export function summaryOf({
    title,
    summary
}: Pick<NewsItemPublicResponse, 'title' | 'summary'>): string | null {
    const text = summary?.trim() ?? '';
    const start = title.replace(/(?:…|\.{3})$/, '').trim();
    const rest = text.startsWith(start) ? text.slice(start.length) : text;
    // A title cut in the middle of a word leaves half of it: then the whole text is clearer.
    if (/^[\p{L}\p{N}]/u.test(rest)) return text;
    const clean = rest.replace(/^[\s.…,:;]+/, '');
    return clean === '' ? null : clean;
}

/** What the link to the original of a post says, in the page that the post has in the site. */
export const originalAction = ({
    socialNetwork
}: Pick<NewsItemPublicResponse, 'socialNetwork'>): string =>
    socialNetwork === null
        ? 'Ver la publicación original'
        : `Ver la publicación en ${NETWORK_NAMES[socialNetwork]}`;

/** Video that can go behind a section. One of YouTube cannot: it brings its own controls. */
export const backgroundVideo = ({
    video
}: {
    readonly video: MediaPublic | null;
}): MediaPublic | null => (video?.kind === 'video' && video.provider !== 'youtube' ? video : null);

/** Address of a branch with its town, which whoever loads it may leave out. */
export function fullAddress({
    address,
    locality,
    province
}: Pick<BranchPublicResponse, 'address' | 'locality' | 'province'>): string {
    const town = `${locality}, ${province}`;
    if (address === null) return town;
    return address.toLowerCase().includes(locality.toLowerCase()) ? address : `${address}, ${town}`;
}

/** Map of a branch: the loaded one or a search of its position or its address. */
export function mapHref({
    mapsUrl,
    latitude,
    longitude,
    address
}: Pick<BranchPublicResponse, 'mapsUrl' | 'latitude' | 'longitude' | 'address'>): string | null {
    if (mapsUrl !== null) return mapsUrl;
    const place = latitude !== null && longitude !== null ? `${latitude},${longitude}` : address;
    return place === null
        ? null
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
}
