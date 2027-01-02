import type { APIRoute } from 'astro';
import { getSiteSettings } from '../lib/env.ts';

/**
 * Search engines can read everything: what must not appear says so in its own answer, and to
 * know it they have to be able to ask for it.
 */
export const GET: APIRoute = () => {
    const { webUrl, isIndexable } = getSiteSettings();
    const sitemap = isIndexable ? `\nSitemap: ${webUrl}/sitemap.xml\n` : '';
    return new Response(`User-agent: *\nDisallow:\n${sitemap}`, {
        headers: { 'content-type': 'text/plain; charset=utf-8' }
    });
};
