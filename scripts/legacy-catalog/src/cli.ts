import { join, resolve } from 'node:path';
import { env } from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { assembleManifests } from './assemble.ts';
import { crawlSite, parseSitemap } from './crawl.ts';
import { toCsv } from './csv.ts';
import { BlockedError, createHttpClient } from './http-client.ts';
import { nestedCategoryUrls } from './listings.ts';
import { readListings } from './read-listings.ts';
import { findCoverageGaps, renderReport } from './report.ts';
import { createPageStore, writeAtomic } from './store.ts';
import { ORIGIN } from './urls.ts';
import { VARIANT_COLUMNS } from './variants.ts';

const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const CONCURRENCY = 2;
const HELP = `Usage: pnpm legacy:extract [options]
  --resume        reuse pages already saved in .legacy-cache
  --dry-run       read the sitemap only, write nothing
  --limit <n>     visit at most n pages (the report is marked as partial)
  --output <dir>  output directory (default: data/legacy, or .legacy-cache/partial
                  when the coverage is incomplete)
  --delay <ms>    minimum interval between request starts (default: 400)`;

const optionsSchema = z.object({
    resume: z.boolean().default(false),
    'dry-run': z.boolean().default(false),
    help: z.boolean().default(false),
    limit: z.coerce.number().int().positive().optional(),
    delay: z.coerce.number().int().min(200).default(400),
    output: z.string().min(1).optional()
});

const now = (): Date => new Date();

const jsonl = (records: readonly unknown[]): string =>
    records.map((record) => `${JSON.stringify(record)}\n`).join('');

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
    const { listings, errors } = await readListings({ client, store, resume, now });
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
    const gaps = findCoverageGaps({ crawl, manifests, listings });
    // An incomplete run never replaces the reviewed manifests unless asked to.
    const output =
        options.output === undefined
            ? join(ROOT, gaps.length === 0 ? 'data/legacy' : '.legacy-cache/partial')
            : resolve(env.INIT_CWD ?? process.cwd(), options.output);
    for (const [name, text] of Object.entries(files)) {
        await writeAtomic({ path: join(output, name), text });
    }

    console.info(
        `${manifests.urls.length} URLs, ${manifests.products.length} products, ` +
            `${manifests.errors.length} errors, ${crawl.requests} page requests. Output: ${output}`
    );
    for (const gap of gaps) {
        console.warn(`Coverage gap: ${gap}`);
    }
    return gaps.length === 0 ? 0 : 1;
};

try {
    process.exitCode = await main();
} catch (error) {
    if (!(error instanceof BlockedError)) {
        throw error;
    }
    console.error(`${error.message}. The run stopped and nothing was written.`);
    process.exitCode = 1;
}
