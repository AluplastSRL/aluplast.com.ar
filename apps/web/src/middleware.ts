import { defineMiddleware } from 'astro:middleware';
import { createVisitorLimit } from '@repo/config';
import { redirectsPublicResponseSchema } from '@repo/schemas';
import { findRedirect } from './lib/addresses.ts';
import { readSite } from './lib/api.ts';
import { compressPage } from './lib/compress.ts';
import { getSiteSettings } from './lib/env.ts';
import { secondsToWait } from './lib/visitors.ts';

/** Far above a person that browses, also several behind one address: it only stops floods. */
const PAGES_PER_MINUTE = 300;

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

/** Requests already counted: Astro runs this again to draw the page of an unknown address. */
const counted = new WeakSet<Request>();
const visitors = createVisitorLimit({ limit: PAGES_PER_MINUTE, windowMs: 60_000 });

/** Runs around every page. In development the pages are not compressed. */
export const onRequest = defineMiddleware(async ({ request, url }, next) => {
    const wait = counted.has(request)
        ? null
        : secondsToWait({ request, visitors, header: getSiteSettings().clientIpHeader });
    counted.add(request);
    if (wait !== null) {
        return new Response('Demasiadas visitas seguidas. Vuelva a intentarlo en un minuto.', {
            status: 429,
            headers: { 'content-type': 'text/plain; charset=utf-8', 'retry-after': String(wait) }
        });
    }
    const page = await next();
    const response = page.status === 404 ? await answerMissing({ url, page }) : page;
    if (!getSiteSettings().isIndexable) response.headers.set('x-robots-tag', 'noindex, nofollow');
    return import.meta.env.DEV ? response : compressPage({ request, response });
});
