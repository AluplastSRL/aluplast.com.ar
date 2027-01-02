import { buildPagePath, type SitemapResponse } from '@repo/schemas';
import { PATHS } from './navigation.ts';

const FIXED = Object.values(PATHS).filter((path) => path !== PATHS.order);

/** Every page that can appear in a search engine, in the format that they read. */
export function buildSitemap({
    items,
    webUrl
}: {
    readonly items: SitemapResponse['items'];
    readonly webUrl: string;
}): string {
    const entry = (path: string, updatedAt?: string) =>
        `<url><loc>${new URL(path, webUrl).href}</loc>${updatedAt === undefined ? '' : `<lastmod>${updatedAt}</lastmod>`}</url>`;
    const entries = [
        ...FIXED.map((path) => entry(path)),
        ...items.map(({ kind, slug, updatedAt }) => entry(buildPagePath({ kind, slug }), updatedAt))
    ];
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('')}</urlset>\n`;
}
