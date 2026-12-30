import { parse } from 'node-html-parser';
import { BlockedError, FetchFailedError, type HttpClient } from './http-client.ts';
import type { ErrorRecord } from './schemas.ts';
import type { PageStore, StoredPage } from './store.ts';
import { ORIGIN, toPageUrl } from './urls.ts';

/** Page reached by the crawl, with its provenance. */
export interface CrawledPage extends StoredPage {
    readonly discoveredFrom: string;
}

/** Outcome of a crawl. It is returned even when the run stops early. */
export interface CrawlResult {
    readonly pages: readonly CrawledPage[];
    readonly errors: readonly ErrorRecord[];
    readonly sitemapUrls: ReadonlySet<string>;
    readonly pending: readonly string[];
    readonly blocked: boolean;
    readonly requests: number;
}

/** Crawl settings. */
export interface CrawlOptions {
    readonly client: HttpClient;
    readonly store: PageStore;
    readonly resume: boolean;
    readonly limit: number | null;
    readonly concurrency: number;
    /** Extra routes known from the category tree that no page links to. */
    readonly seeds?: readonly string[];
    readonly now: () => Date;
    readonly onProgress?: (input: { readonly done: number; readonly queued: number }) => void;
}

/** Reads the page URLs declared by a sitemap. */
export const parseSitemap = ({ xml }: { readonly xml: string }): string[] =>
    [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].flatMap((match) => {
        const url = toPageUrl({ href: match[1] ?? '', base: ORIGIN });
        return url === null ? [] : [url];
    });

/** Paths disallowed for every agent by robots.txt. */
export const parseDisallowed = ({ robots }: { readonly robots: string }): string[] => {
    const rules: string[] = [];
    let applies = false;
    for (const line of robots.split(/\r?\n/)) {
        const [field = '', ...rest] = line.replace(/#.*/, '').split(':');
        const value = rest.join(':').trim();
        if (field.trim().toLowerCase() === 'user-agent') {
            applies = value === '*';
        } else if (applies && field.trim().toLowerCase() === 'disallow' && value !== '') {
            rules.push(value);
        }
    }
    return rules;
};

/** In-scope page links of an HTML document. */
export const extractPageLinks = (input: {
    readonly html: string;
    readonly url: string;
}): string[] => {
    const links = parse(input.html)
        .querySelectorAll('a[href]')
        .map((a) => toPageUrl({ href: a.getAttribute('href') ?? '', base: input.url }));
    return [...new Set(links.filter((link) => link !== null))];
};

/** Fetches a URL through the checkpoint. */
export const fetchStored = async (
    input: Pick<CrawlOptions, 'client' | 'store' | 'resume' | 'now'> & { readonly url: string }
): Promise<{ readonly page: StoredPage; readonly fromNetwork: boolean }> => {
    const cached = input.resume ? await input.store.load({ url: input.url }) : null;
    if (cached !== null) {
        return { page: cached, fromNetwork: false };
    }
    const { status, body, location } = await input.client.get({ url: input.url });
    const page = { url: input.url, status, location, body, fetchedAt: input.now().toISOString() };
    await input.store.save({ page });
    return { page, fromNetwork: true };
};

/** Crawls sitemap URLs and every in-scope link found from them. */
export const crawlSite = async (options: CrawlOptions): Promise<CrawlResult> => {
    const { limit, concurrency, now, onProgress } = options;
    let requests = 0;
    const load = async (url: string): Promise<StoredPage> => {
        const { page, fromNetwork } = await fetchStored({ ...options, url });
        requests += fromNetwork ? 1 : 0;
        return page;
    };

    const robots = await load(`${ORIGIN}/robots.txt`);
    const disallowed = robots.status === 200 ? parseDisallowed({ robots: robots.body }) : [];
    const isAllowed = (url: string): boolean =>
        !disallowed.some((rule) => new URL(url).pathname.startsWith(rule));

    const sitemap = await load(`${ORIGIN}/sitemap.xml`);
    const sitemapUrls = new Set(parseSitemap({ xml: sitemap.body }));
    // Coverage is measured against the sitemap, so an unusable one cannot go unnoticed.
    if (sitemap.status !== 200 || sitemapUrls.size === 0) {
        throw new Error(
            `Unusable sitemap: HTTP ${sitemap.status}, ${sitemapUrls.size} URLs. Retry without --resume.`
        );
    }
    const queue: { url: string; from: string }[] = [];
    const seen = new Set<string>();
    const enqueue = (url: string, from: string): void => {
        if (!seen.has(url) && isAllowed(url)) {
            seen.add(url);
            queue.push({ url, from });
        }
    };
    for (const url of sitemapUrls) {
        enqueue(url, 'sitemap');
    }

    for (const url of options.seeds ?? []) {
        enqueue(url, 'category_tree');
    }

    const pages: CrawledPage[] = [];
    const errors: ErrorRecord[] = [];
    let started = 0;
    let active = 0;
    let blocked = false;

    const visit = async ({ url, from }: { url: string; from: string }): Promise<void> => {
        try {
            const page = await load(url);
            pages.push({ ...page, discoveredFrom: from });
            const target = page.location && toPageUrl({ href: page.location, base: url });
            if (target) {
                enqueue(target, url);
            }
            if (page.status === 200) {
                for (const link of extractPageLinks({ html: page.body, url })) {
                    enqueue(link, url);
                }
            } else if (page.status >= 400) {
                errors.push({
                    url,
                    stage: 'fetch',
                    httpStatus: page.status,
                    message: `HTTP ${page.status}, linked from ${from}`,
                    attempts: 1,
                    at: page.fetchedAt
                });
            }
        } catch (error) {
            blocked ||= error instanceof BlockedError;
            errors.push({
                url,
                stage: 'fetch',
                httpStatus: error instanceof FetchFailedError ? error.httpStatus : null,
                message: error instanceof Error ? error.message : String(error),
                attempts: error instanceof FetchFailedError ? error.attempts : 1,
                at: now().toISOString()
            });
        }
        onProgress?.({ done: pages.length, queued: queue.length });
    };

    await new Promise<void>((resolve) => {
        const pump = (): void => {
            while (active < concurrency && !blocked && (limit === null || started < limit)) {
                const next = queue.shift();
                if (next === undefined) {
                    break;
                }
                active += 1;
                started += 1;
                void visit(next).finally(() => {
                    active -= 1;
                    pump();
                });
            }
            if (active === 0) {
                resolve();
            }
        };
        pump();
    });

    pages.sort((a, b) => a.url.localeCompare(b.url));
    return {
        pages,
        errors,
        sitemapUrls,
        pending: queue.map(({ url }) => url),
        blocked,
        requests
    };
};
