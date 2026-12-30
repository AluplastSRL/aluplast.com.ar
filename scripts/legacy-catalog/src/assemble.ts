import type { CrawlResult } from './crawl.ts';
import { type Listing, parseShownCount } from './listings.ts';
import { normalizeProduct } from './normalize.ts';
import { findVideoUrls, parseContentPage } from './parse-content.ts';
import { parsePageMeta, parseProductPage } from './parse-product.ts';
import {
    type AssetRecord,
    assetRecordSchema,
    type Catalog,
    type ContentRecord,
    type ErrorRecord,
    type NormalizedProduct,
    type RawProduct,
    type UrlRecord,
    urlRecordSchema
} from './schemas.ts';
import { sha256 } from './store.ts';
import { CATALOG_PATHS, classifyUrl, ORIGIN } from './urls.ts';
import { buildVariantRows, type VariantRow } from './variants.ts';

/** Three independent counts of one category. */
export interface CategoryCount {
    readonly catalog: Catalog;
    readonly category: string;
    readonly parent: string | null;
    readonly listed: number;
    readonly shownOnPage: number | null;
    readonly extracted: number;
    readonly missing: readonly string[];
}

/** Redirect candidate. The target stays empty until the new routes are approved. */
export interface RedirectRow {
    readonly legacyUrl: string;
    readonly resolvesTo: string;
    readonly reason: string;
    readonly newPath: string | null;
    readonly status: string;
}

/** Every manifest of an extraction. */
export interface Manifests {
    readonly urls: readonly UrlRecord[];
    readonly rawProducts: readonly RawProduct[];
    readonly products: readonly NormalizedProduct[];
    readonly content: readonly ContentRecord[];
    readonly assets: readonly AssetRecord[];
    readonly variants: readonly VariantRow[];
    readonly redirects: readonly RedirectRow[];
    readonly errors: readonly ErrorRecord[];
    readonly categories: readonly CategoryCount[];
}

/**
 * Flat equivalent of a nested category route (`/parent/child` to `/child`).
 * Nested routes declare their parent as canonical but list the child's products.
 */
const flatCategoryUrl = (input: {
    readonly url: string;
    readonly known: ReadonlySet<string>;
}): string | null => {
    const { url, known } = input;
    const segments = new URL(url).pathname.split('/');
    const parent = `${ORIGIN}${segments.slice(0, -1).join('/')}`;
    if (classifyUrl({ url }) !== 'category' || classifyUrl({ url: parent }) !== 'category') {
        return null;
    }
    const flat = `${ORIGIN}${[...segments.slice(0, -2), segments.at(-1)].join('/')}`;
    return known.has(flat) ? flat : null;
};

const buildUrlRecords = (crawl: CrawlResult): UrlRecord[] => {
    const known = new Set(crawl.pages.map(({ url }) => url));
    return crawl.pages.map((page) => {
        const { url } = page;
        const { title, canonicalUrl } = parsePageMeta({ html: page.body });
        const flat = flatCategoryUrl({ url, known });
        const isSelf = canonicalUrl === url || `${canonicalUrl}/` === url;
        const canonicalAlias = isSelf ? null : canonicalUrl;
        const isError = page.status >= 400;
        const inSitemap = crawl.sitemapUrls.has(url);
        return urlRecordSchema.parse({
            url,
            canonicalUrl: isError ? null : canonicalUrl,
            aliasOf: isError ? null : (flat ?? canonicalAlias),
            kind: classifyUrl({ url }),
            httpStatus: page.status,
            redirectedTo: page.location,
            title,
            inSitemap,
            discoveredFrom: page.discoveredFrom,
            fetchedAt: page.fetchedAt,
            sourceHash: sha256({ text: page.body }),
            issues: [
                ...(isError ? ['http_error'] : []),
                ...(flat !== null && canonicalAlias !== flat ? ['canonical_points_to_parent'] : []),
                ...(!isError && canonicalUrl === null ? ['missing_canonical'] : []),
                ...(inSitemap ? [] : ['not_in_sitemap'])
            ]
        });
    });
};

const buildAssets = (input: {
    readonly products: readonly RawProduct[];
    readonly content: readonly ContentRecord[];
    readonly crawl: CrawlResult;
}): AssetRecord[] => {
    const assets = new Map<string, AssetRecord>();
    const add = (asset: Pick<AssetRecord, 'url' | 'type' | 'originalName'>, page: string): void => {
        const previous = assets.get(asset.url);
        assets.set(
            asset.url,
            assetRecordSchema.parse({
                ...asset,
                usedBy: [...new Set([...(previous?.usedBy ?? []), page])],
                originalName: previous?.originalName ?? asset.originalName,
                verified: false
            })
        );
    };
    for (const { sourceUrl, images, documents } of input.products) {
        for (const { url, originalName } of images) {
            add({ url, type: 'image', originalName }, sourceUrl);
        }
        for (const { url, name } of documents) {
            add({ url, type: 'document', originalName: name }, sourceUrl);
        }
    }
    for (const { sourceUrl, mediaUrls } of input.content) {
        for (const url of mediaUrls) {
            add({ url, type: 'image', originalName: null }, sourceUrl);
        }
    }
    for (const { url: page, body } of input.crawl.pages) {
        for (const url of findVideoUrls({ html: body })) {
            add({ url, type: 'video', originalName: null }, page);
        }
    }
    return [...assets.values()];
};

const buildCategoryCounts = (input: {
    readonly crawl: CrawlResult;
    readonly listings: readonly Listing[];
    readonly products: readonly RawProduct[];
}): CategoryCount[] =>
    input.listings.flatMap(({ catalog, category, parent, items }) => {
        if (category === null) {
            return [];
        }
        const slugs = new Set(
            input.products
                .filter(
                    (product) =>
                        product.catalog === catalog &&
                        product.categories.some(({ slug }) => slug === category)
                )
                .map(({ slug }) => slug)
        );
        const route = `${ORIGIN}${CATALOG_PATHS[catalog]}/${category}`;
        const page = input.crawl.pages.find(({ url }) => url === route);
        return [
            {
                catalog,
                category,
                parent,
                listed: items.length,
                shownOnPage: page ? parseShownCount({ html: page.body }) : null,
                extracted: slugs.size,
                missing: items.map(({ slug }) => slug).filter((slug) => !slugs.has(slug))
            }
        ];
    });

/** Turns crawled pages into validated manifests. A bad page becomes an error record. */
export const assembleManifests = (input: {
    readonly crawl: CrawlResult;
    readonly listings: readonly Listing[];
}): Manifests => {
    const { crawl, listings } = input;
    const errors: ErrorRecord[] = [...crawl.errors];
    const rawProducts: RawProduct[] = [];
    const content: ContentRecord[] = [];
    const prices = new Map(
        listings.flatMap(({ catalog, items }) =>
            items.flatMap(({ slug, price, currency }) =>
                price === null ? [] : [[`${catalog}/${slug}`, { price, currency }] as const]
            )
        )
    );

    for (const { url, status, body, fetchedAt } of crawl.pages) {
        if (status !== 200) {
            continue;
        }
        try {
            const page = { url, html: body, fetchedAt };
            if (classifyUrl({ url }) === 'product') {
                const product = parseProductPage(page);
                const price = prices.get(`${product.catalog}/${product.slug}`) ?? null;
                rawProducts.push({ ...product, searchIndexPrice: price });
            } else {
                content.push(...parseContentPage(page));
            }
        } catch (error) {
            errors.push({
                url,
                stage: 'parse',
                httpStatus: status,
                message: error instanceof Error ? error.message : String(error),
                attempts: 1,
                at: fetchedAt
            });
        }
    }

    const slugsOf = (catalog: Catalog): Set<string> =>
        new Set(rawProducts.filter((p) => p.catalog === catalog).map(({ slug }) => slug));
    const slugs = { institutional: slugsOf('institutional'), design: slugsOf('design') };
    const urls = buildUrlRecords(crawl);

    return {
        urls,
        rawProducts,
        products: rawProducts.map((product) =>
            normalizeProduct({
                product,
                slugsInOtherCatalog:
                    product.catalog === 'design' ? slugs.institutional : slugs.design
            })
        ),
        content,
        assets: buildAssets({ products: rawProducts, content, crawl }),
        variants: buildVariantRows({ products: rawProducts }),
        redirects: urls
            .filter(({ httpStatus }) => httpStatus < 400)
            .map(({ url, aliasOf, redirectedTo }) => ({
                legacyUrl: url,
                resolvesTo:
                    aliasOf ?? (redirectedTo === null ? url : new URL(redirectedTo, url).href),
                reason:
                    aliasOf !== null
                        ? 'legacy_alias'
                        : redirectedTo !== null
                          ? 'legacy_redirect'
                          : 'legacy_page',
                newPath: null,
                status: 'pending_new_routes'
            })),
        errors,
        categories: buildCategoryCounts({ crawl, listings, products: rawProducts })
    };
};
