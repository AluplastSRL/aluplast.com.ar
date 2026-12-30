import { join, resolve } from 'node:path';
import { env } from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { assembleManifests } from './assemble.ts';
import { crawlSite, fetchStored, parseSitemap } from './crawl.ts';
import { toCsv } from './csv.ts';
import { createHttpClient, type HttpClient } from './http-client.ts';
import { type Listing, loadListings, nestedCategoryUrls } from './listings.ts';
import { findCoverageGaps, renderReport } from './report.ts';
import type { ErrorRecord } from './schemas.ts';
import { createPageStore, type PageStore, writeAtomic } from './store.ts';
import { ORIGIN } from './urls.ts';
import { VARIANT_COLUMNS } from './variants.ts';

const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const CONCURRENCY = 2;
const HELP = `Usage: pnpm legacy:extract [options]
  --resume        reuse pages already saved in .legacy-cache
  --dry-run       read the sitemap only, write nothing
  --limit <n>     visit at most n pages (the report is marked as partial)
  --output <dir>  output directory (default: data/legacy)
  --delay <ms>    minimum interval between request starts (default: 400)`;

const optionsSchema = z.object({
    resume: z.boolean().default(false),
    'dry-run': z.boolean().default(false),
    help: z.boolean().default(false),
    limit: z.coerce.number().int().positive().optional(),
    delay: z.coerce.number().int().min(200).default(400),
    output: z.string().min(1).default(join(ROOT, 'data/legacy'))
});

const now = (): Date => new Date();

const jsonl = (records: readonly unknown[]): string =>
    records.map((record) => `${JSON.stringify(record)}\n`).join('');

/** Reads the published listings. A failure is reported as an error record. */
const readListings = async (input: {
    readonly client: HttpClient;
    readonly store: PageStore;
    readonly resume: boolean;
}): Promise<{ readonly listings: readonly Listing[]; readonly errors: readonly ErrorRecord[] }> => {
    try {
        const listings = await loadListings({
            getJson: async ({ url }) => {
                const { page } = await fetchStored({ ...input, now, url });
                if (page.status !== 200) {
                    throw new Error(`HTTP ${page.status} at ${url}`);
                }
                return JSON.parse(page.body);
            }
        });
        return { listings, errors: [] };
    } catch (error) {
        const record: ErrorRecord = {
            url: `${ORIGIN}/api-data/manifest.json`,
            stage: 'fetch',
            httpStatus: null,
            message: error instanceof Error ? error.message : String(error),
            attempts: 1,
            at: now().toISOString()
        };
        return { listings: [], errors: [record] };
    }
};

const main = async (): Promise<number> => {
    if (env.CI) {
        console.error('The legacy extraction is a manual task and must not run in CI.');
        return 2;
    }
    const { values } = parseArgs({
        args: process.argv.slice(2).filter((arg) => arg !== '--'),
        options: {
            resume: { type: 'boolean' },
            'dry-run': { type: 'boolean' },
            help: { type: 'boolean' },
            limit: { type: 'string' },
            delay: { type: 'string' },
            output: { type: 'string' }
        }
    });
    const options = optionsSchema.parse(values);
    if (options.help) {
        console.info(HELP);
        return 0;
    }
    const client = createHttpClient({ origin: ORIGIN, minIntervalMs: options.delay });
    if (options['dry-run']) {
        const { body } = await client.get({ url: `${ORIGIN}/sitemap.xml` });
        console.info(
            `Dry run: ${parseSitemap({ xml: body }).length} sitemap URLs. Nothing written.`
        );
        return 0;
    }

    const store = createPageStore({ dir: join(ROOT, '.legacy-cache') });
    const { resume } = options;
    const { listings, errors } = await readListings({ client, store, resume });
    const crawl = await crawlSite({
        seeds: nestedCategoryUrls({ listings }),
        client,
        store,
        resume,
        limit: options.limit ?? null,
        concurrency: CONCURRENCY,
        now,
        onProgress: ({ done, queued }) => {
            if (done % 25 === 0) {
                console.info(`${done} pages, ${queued} queued`);
            }
        }
    });
    const assembled = assembleManifests({ crawl, listings });
    const manifests = { ...assembled, errors: [...assembled.errors, ...errors] };
    const files: Readonly<Record<string, string>> = {
        'urls.jsonl': jsonl(manifests.urls),
        'products.raw.jsonl': jsonl(manifests.rawProducts),
        'products.normalized.jsonl': jsonl(manifests.products),
        'content.jsonl': jsonl(manifests.content),
        'assets.jsonl': jsonl(manifests.assets),
        'errors.jsonl': jsonl(manifests.errors),
        'variants.csv': toCsv({ columns: VARIANT_COLUMNS, rows: manifests.variants }),
        'redirects.csv': toCsv({
            columns: ['legacyUrl', 'resolvesTo', 'reason', 'newPath', 'status'],
            rows: manifests.redirects
        }),
        'report.md': renderReport({
            crawl,
            manifests,
            listings,
            generatedAt: now().toISOString()
        })
    };
    const output = resolve(env.INIT_CWD ?? process.cwd(), options.output);
    for (const [name, text] of Object.entries(files)) {
        await writeAtomic({ path: join(output, name), text });
    }

    const gaps = findCoverageGaps({ crawl, manifests, listings });
    console.info(
        `${manifests.urls.length} URLs, ${manifests.products.length} products, ` +
            `${manifests.errors.length} errors, ${crawl.requests} page requests. Output: ${output}`
    );
    for (const gap of gaps) {
        console.warn(`Coverage gap: ${gap}`);
    }
    return gaps.length === 0 ? 0 : 1;
};

process.exitCode = await main();
