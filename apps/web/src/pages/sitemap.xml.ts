import { sitemapResponseSchema } from '@repo/schemas';
import type { APIRoute } from 'astro';
import { readSite } from '../lib/api.ts';
import { getSiteSettings } from '../lib/env.ts';
import { buildSitemap } from '../lib/sitemap.ts';

/** List of pages for search engines. Without the API it asks them to come back later. */
export const GET: APIRoute = async () => {
    const list = await readSite({ path: '/sitemap', schema: sitemapResponseSchema });
    if (list === null) {
        return new Response(null, { status: 503, headers: { 'retry-after': '60' } });
    }
    const body = buildSitemap({ items: list.items, webUrl: getSiteSettings().webUrl });
    return new Response(body, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
};
