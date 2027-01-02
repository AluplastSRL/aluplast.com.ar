import { defineMiddleware } from 'astro:middleware';
import { redirectsPublicResponseSchema } from '@repo/schemas';
import { findRedirect } from './lib/addresses.ts';
import { readSite } from './lib/api.ts';
import { compressPage } from './lib/compress.ts';
import { getSiteSettings } from './lib/env.ts';

/** Answer for an address without a page: where it moved, if it did. */
async function answerMissing({
    url,
    page
}: {
    readonly url: URL;
    readonly page: Response;
}): Promise<Response> {
    const list = await readSite({ path: '/redirects', schema: redirectsPublicResponseSchema });
    // Nobody can say that it does not exist: a search engine would forget an address that moved.
    if (list === null) {
        const headers = new Headers(page.headers);
        headers.set('retry-after', '60');
        return new Response(page.body, { status: 503, headers });
    }
    const location = findRedirect({ url, redirects: list.items });
    return location === null ? page : new Response(null, { status: 301, headers: { location } });
}

/** Runs around every page. In development the pages are not compressed. */
export const onRequest = defineMiddleware(async ({ request, url }, next) => {
    const page = await next();
    const response = page.status === 404 ? await answerMissing({ url, page }) : page;
    if (!getSiteSettings().isIndexable) response.headers.set('x-robots-tag', 'noindex, nofollow');
    return import.meta.env.DEV ? response : compressPage({ request, response });
});
