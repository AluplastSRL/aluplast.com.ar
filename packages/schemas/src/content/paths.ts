import type { SITEMAP_KINDS } from './redirect.schema.ts';

/** Page types that have their own address. */
export type PageKind = (typeof SITEMAP_KINDS)[number];

/**
 * First segment of each page type, the same in both sites. PROVISIONAL: the final
 * addresses depend on the Search Console review (docs/31). Changing a value after the
 * launch requires redirects for every published page of that type.
 */
export const PAGE_SEGMENTS: Readonly<Record<PageKind, string>> = {
    category: 'catalogo',
    product: 'productos',
    project: 'proyectos',
    news: 'novedades',
    service: 'servicios',
    branch: 'sucursales'
};

/** Path of a page: without `.html` and always with a trailing slash. */
export function buildPagePath({
    kind,
    slug
}: {
    readonly kind: PageKind;
    readonly slug: string;
}): string {
    return `/${PAGE_SEGMENTS[kind]}/${slug}/`;
}
