import { describe, expect, it } from 'vitest';
import { assembleManifests } from '../src/assemble.ts';
import { type CrawlResult, crawlSite, parseDisallowed } from '../src/crawl.ts';
import { BlockedError, createHttpClient, FetchFailedError } from '../src/http-client.ts';
import type { Listing } from '../src/listings.ts';
import { readListings } from '../src/read-listings.ts';
import { findCoverageGaps } from '../src/report.ts';
import type { PageStore } from '../src/store.ts';
import { ORIGIN } from '../src/urls.ts';
import { categoryPage, productPage } from './fixtures/pages.ts';
import { fakeFetch, memoryStore } from './support.ts';

const CATALOG = '/catalogo-de-aluminio-y-pvc';
const sitemap = (paths: readonly string[]): string =>
    `<urlset>${paths.map((path) => `<url><loc>${ORIGIN}${path}</loc></url>`).join('')}</urlset>`;

const site = {
    [`${ORIGIN}/robots.txt`]: () => new Response('User-Agent: *\nDisallow: /privado'),
    [`${ORIGIN}/sitemap.xml`]: () => new Response(sitemap([`${CATALOG}/mamparas`])),
    [`${ORIGIN}${CATALOG}/mamparas`]: () =>
        new Response(
            categoryPage({
                count: 2,
                links: [
                    `${CATALOG}/box.html`,
                    `${CATALOG}/box.html?ref=1`,
                    `${CATALOG}/panel.html`,
                    `${CATALOG}/mamparas?page=2`,
                    '/privado/x'
                ]
            })
        ),
    [`${ORIGIN}${CATALOG}/box.html`]: () => new Response(productPage({ slug: 'box' })),
    [`${ORIGIN}${CATALOG}/panel.html`]: () => new Response(productPage({ slug: 'panel' }))
};

const clientFor = (fetchFn: typeof fetch) =>
    createHttpClient({ origin: ORIGIN, minIntervalMs: 0, fetchFn, sleep: async () => undefined });

const crawl = (input: {
    readonly fetchFn: typeof fetch;
    readonly store?: PageStore;
    readonly resume?: boolean;
    readonly limit?: number;
    readonly seeds?: readonly string[];
}): Promise<CrawlResult> =>
    crawlSite({
        client: clientFor(input.fetchFn),
        store: input.store ?? memoryStore(),
        resume: input.resume ?? false,
        limit: input.limit ?? null,
        seeds: input.seeds ?? [],
        concurrency: 2,
        now: () => new Date(0)
    });

const listing = (slugs: readonly string[]): Listing[] => [
    {
        catalog: 'institutional',
        category: 'mamparas',
        parent: null,
        items: slugs.map((slug) => ({ slug, price: null, currency: null }))
    }
];

describe('crawlSite', () => {
    it('follows links once, ignoring queries, and respects robots.txt', async () => {
        const { fetchFn, calls } = fakeFetch(site);

        const result = await crawl({ fetchFn });

        expect(result.pages.map(({ url }) => url)).toEqual([
            `${ORIGIN}${CATALOG}/box.html`,
            `${ORIGIN}${CATALOG}/mamparas`,
            `${ORIGIN}${CATALOG}/panel.html`
        ]);
        expect(new Set(calls).size).toBe(calls.length);
        expect(calls.some((url) => url.includes('/privado'))).toBe(false);
    });

    it('resumes from the checkpoint without repeating requests', async () => {
        const store = memoryStore();
        const first = fakeFetch(site);
        const partial = await crawl({ fetchFn: first.fetchFn, store, limit: 1 });
        const second = fakeFetch(site);

        const resumed = await crawl({ fetchFn: second.fetchFn, store, resume: true });

        expect(partial.pending).toHaveLength(2);
        expect(resumed.pages).toHaveLength(3);
        expect(second.calls).toHaveLength(2);
    });

    it('keeps going after a network failure and records it', async () => {
        const { fetchFn } = fakeFetch({
            ...site,
            [`${ORIGIN}${CATALOG}/box.html`]: () => {
                throw new TypeError('connection reset');
            }
        });

        const result = await crawl({ fetchFn });

        expect(result.pages).toHaveLength(2);
        expect(result.errors).toMatchObject([{ message: 'connection reset', attempts: 4 }]);
    });

    it('stops the whole run when access is refused', async () => {
        const { fetchFn, calls } = fakeFetch({
            ...site,
            [`${ORIGIN}${CATALOG}/mamparas`]: () => new Response('', { status: 403 })
        });

        const result = await crawl({ fetchFn });

        expect(result.blocked).toBe(true);
        expect(calls).toHaveLength(3);
    });

    it.each([
        ['missing', () => new Response('', { status: 404 })],
        ['a sitemap index', () => new Response(sitemap(['/sitemap-1.xml']))]
    ])('refuses to run when the sitemap is %s', async (_case, respond) => {
        const { fetchFn } = fakeFetch({ ...site, [`${ORIGIN}/sitemap.xml`]: respond });

        await expect(crawl({ fetchFn })).rejects.toThrow('Unusable sitemap');
    });

    it('keeps the target of a redirected URL', async () => {
        const { fetchFn } = fakeFetch({
            ...site,
            [`${ORIGIN}${CATALOG}/panel.html`]: () =>
                new Response(null, { status: 301, headers: { location: `${CATALOG}/box.html` } })
        });

        const result = await crawl({ fetchFn });
        const { redirects } = assembleManifests({ crawl: result, listings: [] });

        expect(
            redirects.find(({ legacyUrl }) => legacyUrl === `${ORIGIN}${CATALOG}/panel.html`)
        ).toMatchObject({
            resolvesTo: `${ORIGIN}${CATALOG}/box.html`,
            reason: 'legacy_redirect'
        });
    });

    it('visits nested category routes that no page links to', async () => {
        const nested = `${ORIGIN}${CATALOG}/banio/mamparas`;
        const { fetchFn } = fakeFetch({
            ...site,
            [nested]: () => new Response(categoryPage({ count: 2, links: [] }))
        });

        const result = await crawl({ fetchFn, seeds: [nested] });
        const { urls } = assembleManifests({ crawl: result, listings: [] });

        expect(urls.find(({ url }) => url === nested)?.aliasOf).toBe(
            `${ORIGIN}${CATALOG}/mamparas`
        );
    });

    it('reads only the rules that apply to every agent', () => {
        const robots = 'User-agent: other\nDisallow: /a\nUser-agent: *\nDisallow: /b # note';

        expect(parseDisallowed({ robots })).toEqual(['/b']);
    });
});

describe('readListings', () => {
    const read = (status: number) =>
        readListings({
            client: clientFor(async () => new Response('', { status })),
            store: memoryStore(),
            resume: false,
            now: () => new Date(0)
        });

    it('stops the run when access is refused', async () => {
        await expect(read(403)).rejects.toBeInstanceOf(BlockedError);
    });

    it('records any other failure', async () => {
        const { listings, errors } = await read(404);

        expect(listings).toEqual([]);
        expect(errors).toHaveLength(1);
    });
});

describe('createHttpClient', () => {
    it('honours Retry-After and then succeeds', async () => {
        const waits: number[] = [];
        let attempts = 0;
        const client = createHttpClient({
            origin: ORIGIN,
            minIntervalMs: 0,
            sleep: async (ms) => {
                waits.push(ms);
            },
            fetchFn: async () => {
                attempts += 1;
                return attempts === 1
                    ? new Response('', { status: 429, headers: { 'retry-after': '7' } })
                    : new Response('ok');
            }
        });

        const result = await client.get({ url: `${ORIGIN}/` });

        expect(result.body).toBe('ok');
        expect(waits).toContain(7000);
    });

    it('gives up after repeated 5xx, rejects challenges and foreign hosts', async () => {
        const failing = clientFor(async () => new Response('', { status: 503 }));
        const challenged = clientFor(
            async () => new Response('', { headers: { 'cf-mitigated': 'challenge' } })
        );

        await expect(failing.get({ url: `${ORIGIN}/` })).rejects.toBeInstanceOf(FetchFailedError);
        await expect(challenged.get({ url: `${ORIGIN}/` })).rejects.toBeInstanceOf(BlockedError);
        await expect(failing.get({ url: 'https://example.com/' })).rejects.toThrow('Refusing');
    });
});

describe('coverage', () => {
    it('reports no gaps when listing, page and extracted counts agree', async () => {
        const result = await crawl({ fetchFn: fakeFetch(site).fetchFn });
        const listings = listing(['box', 'panel']);

        const manifests = assembleManifests({ crawl: result, listings });

        expect(manifests.products).toHaveLength(2);
        expect(findCoverageGaps({ crawl: result, manifests, listings })).toEqual([]);
    });

    it('reports a listed product that was not extracted', async () => {
        const result = await crawl({ fetchFn: fakeFetch(site).fetchFn });
        const listings = listing(['box', 'panel', 'perdido']);

        const manifests = assembleManifests({ crawl: result, listings });

        expect(manifests.categories[0]?.missing).toEqual(['perdido']);
        expect(findCoverageGaps({ crawl: result, manifests, listings })).toHaveLength(1);
    });
});
