import {
    type AttributeInsert,
    type CategoryInsert,
    type FinishInsert,
    type LineInsert,
    type Measure,
    type ProductInsert,
    type ProductModelInsert,
    SITES,
    type Site
} from '@repo/schemas';
import type { Measure as LegacyMeasure, NormalizedProduct, RawProduct } from '../schemas.ts';
import { CATALOG_PATHS } from '../urls.ts';
import type { Manifests } from './manifests.ts';
import { OPENING_LINES, readOpeningLines } from './opening-choices.ts';
import { isOpening, OPENING, readOpening } from './openings.ts';
import { capitalize, htmlToMarkdown, toMatchKey, toSlug } from './text.ts';

/** Categories, lines and finishes are named by slug until the API gives them an id. */
export interface PlannedCategory {
    readonly values: Omit<CategoryInsert, 'parentId' | 'coverMediaId'>;
    readonly parentSlug: string | null;
    readonly coverUrl: string | null;
}

export interface PlannedFinish {
    readonly values: Omit<FinishInsert, 'swatchMediaId'>;
    readonly swatchUrl: string | null;
}

export interface PlannedAttribute {
    readonly values: AttributeInsert;
    readonly options: readonly string[];
}

export interface PlannedProduct {
    readonly values: ProductInsert;
    readonly site: Site;
    readonly slug: string;
    readonly legacyUrl: string;
    readonly isFeatured: boolean;
    readonly position: number;
    /** Drafts of the old site stay as drafts. */
    readonly isPublished: boolean;
    readonly categorySlugs: readonly string[];
    readonly lineSlugs: readonly string[];
    readonly models: readonly ProductModelInsert[];
    /** Colors and fabrics that it offers. */
    readonly finishSlugs: readonly string[];
    /** True if they are the only combination of the product, as the old site published it. */
    readonly isCombination: boolean;
    readonly attributes: readonly { readonly key: string; readonly options: readonly string[] }[];
    readonly imageUrls: readonly string[];
    readonly documentUrls: readonly string[];
}

export interface CatalogPlan {
    readonly categories: readonly PlannedCategory[];
    readonly lines: readonly LineInsert[];
    readonly finishes: readonly PlannedFinish[];
    readonly attributes: readonly PlannedAttribute[];
    readonly products: readonly PlannedProduct[];
}

const unique = <T>(items: readonly T[]): T[] => [...new Set(items)];

/** A measure that could not be read stays as the text that was published. */
const toMeasure = ({ label, kind, min, max, values, unit, raw }: LegacyMeasure): Measure => {
    if (kind === 'set' && values !== null && unit !== null) return { kind, label, values, unit };
    if (kind === 'range' && min !== null && max !== null && unit !== null) {
        return { kind, label, min, max, unit };
    }
    return { kind: 'text', label, text: raw };
};

/** Parent of each category, from the addresses such as `/aberturas/puertas`. */
function readParents({ content }: Manifests): ReadonlyMap<string, string> {
    const parents = new Map<string, string>();
    for (const { type, sourceUrl } of content) {
        if (type !== 'category') continue;
        const { pathname } = new URL(sourceUrl);
        for (const [site, base] of Object.entries(CATALOG_PATHS)) {
            const [parent, child] = pathname.startsWith(`${base}/`)
                ? pathname.slice(base.length + 1).split('/')
                : [];
            if (parent && child) parents.set(`${site}/${child}`, parent);
        }
    }
    return parents;
}

function planCategories(manifests: Manifests): PlannedCategory[] {
    const parents = readParents(manifests);
    const found = new Map<string, PlannedCategory>();
    for (const { catalog: site, categories } of manifests.rawProducts) {
        for (const { slug, label } of categories) {
            const key = `${site}/${slug}`;
            if (found.has(key)) continue;
            const name = capitalize({ text: label });
            const page = `category-${name.toLowerCase()}.png`;
            found.set(key, {
                values: { site, slug, name },
                parentSlug: parents.get(key) ?? null,
                coverUrl:
                    site === 'design' && !parents.has(key)
                        ? (manifests.assets.find(({ url }) => url.endsWith(`/${page}`))?.url ??
                          null)
                        : null
            });
        }
    }
    // Parents first, because a category needs the id of its parent.
    return [...found.values()].sort(
        (a, b) => Number(a.parentSlug !== null) - Number(b.parentSlug !== null)
    );
}

/** Published combination of a title such as «NET: Anodizado Natural + Tela Grey». */
function readCombination({
    product
}: {
    readonly product: NormalizedProduct;
}): { readonly structure: string; readonly fabric: string | null } | null {
    const match = /^(?:NET:|SOFT -|Linea Cubica -)\s*([^+]+?)(?:\s*\+\s*(Tela .+))?$/.exec(
        product.title.trim()
    );
    const structure = match?.[1];
    return structure === undefined ? null : { structure, fabric: match?.[2] ?? null };
}

const TEXTURE = /\/img\/textures\/[^/]+$/;

/** Structure colors, once each, and the fabrics named in the published combinations. */
function planFinishes({ content, products }: Manifests): PlannedFinish[] {
    const found = new Map<string, PlannedFinish>();
    const listedIn = new Map<string, Site[]>();
    for (const { type, title, data, mediaUrls, sourceUrl } of content) {
        const swatchUrl = mediaUrls[0];
        if (type !== 'finish' || swatchUrl === undefined || !TEXTURE.test(swatchUrl)) continue;
        const key = toMatchKey({ text: title });
        const site = new URL(sourceUrl).pathname.startsWith('/aluplast-design/')
            ? 'design'
            : 'institutional';
        listedIn.set(key, unique([...(listedIn.get(key) ?? []), site]));
        const series = typeof data.series === 'string' ? data.series : null;
        // Both sites list the same colors, and only one of them gives the details.
        if (found.has(key) && series === null) continue;
        const details = Array.isArray(data.details) ? data.details.map(String) : [];
        found.set(key, {
            values: {
                kind: 'structure',
                name: title,
                slug: toSlug({ text: title }),
                series,
                details
            },
            swatchUrl
        });
    }
    for (const product of products) {
        const combination = readCombination({ product });
        const structure = toMatchKey({ text: combination?.structure ?? '' });
        if (found.has(structure)) {
            listedIn.set(structure, unique([...(listedIn.get(structure) ?? []), product.catalog]));
        }
        const name = combination?.fabric;
        if (!name) continue;
        const key = toMatchKey({ text: name });
        listedIn.set(key, unique([...(listedIn.get(key) ?? []), product.catalog]));
        const values = { kind: 'fabric', name, slug: toSlug({ text: name }) } as const;
        found.set(key, { values, swatchUrl: null });
    }
    return [...found].map(([key, { values, swatchUrl }]) => ({
        values: { ...values, sites: SITES.filter((site) => listedIn.get(key)?.includes(site)) },
        swatchUrl
    }));
}

/** Options with several values can be filtered. The rest only describe the product. */
const isChoice = ({ values }: NormalizedProduct['options'][number]): boolean => values.length > 1;

/** What a product can be filtered by: its own options and, in doors and windows, how it opens. */
const choicesOf = ({ title, categories, options }: NormalizedProduct) => {
    const opening = readOpening({ title, categories });
    return [
        ...options.filter(isChoice),
        ...(opening === null ? [] : [{ name: OPENING.name, values: [opening] }])
    ];
};

function planAttributes({ products }: Manifests): PlannedAttribute[] {
    const found = new Map<string, { name: string; options: string[] }>();
    for (const { name, values } of products.flatMap(choicesOf)) {
        const key = toSlug({ text: name });
        const options = unique([...(found.get(key)?.options ?? []), ...values]);
        found.set(key, { name, options });
    }
    return [...found].map(([key, { name, options }]) => ({
        values: { key, name, type: 'option', isFilterable: true },
        options
    }));
}

function planProduct({
    product,
    raw,
    position,
    parents,
    finishes
}: {
    readonly product: NormalizedProduct;
    readonly raw: RawProduct;
    readonly position: number;
    readonly parents: ReadonlyMap<string, string>;
    readonly finishes: readonly PlannedFinish[];
}): PlannedProduct {
    const { catalog: site, options } = product;
    const groups = new Map<string, Measure[]>();
    for (const { group, measure } of product.specifications) {
        groups.set(group, [...(groups.get(group) ?? []), toMeasure(measure)]);
    }
    const combination = readCombination({ product });
    const finishSlugs = [combination?.structure, combination?.fabric].flatMap((name) => {
        if (!name) return [];
        const key = toMatchKey({ text: name });
        const finish = finishes.find(({ values }) => toMatchKey({ text: values.name }) === key);
        if (finish === undefined) throw new Error(`Unknown finish: ${name}`);
        return [finish.values.slug];
    });
    // The old site shows its structure colors for every door and window, and not for each one.
    const colorSlugs = isOpening(product)
        ? finishes.flatMap(({ values }) =>
              values.kind === 'structure' && values.sites?.includes(site) ? [values.slug] : []
          )
        : [];
    return {
        values: {
            name: product.title.trim(),
            description: htmlToMarkdown({ html: raw.descriptionHtml ?? '' }),
            features: [
                ...product.features,
                ...options
                    .filter((option) => !isChoice(option))
                    .map(({ name, values }) => ({ title: name, text: values.join(', ') }))
            ],
            specifications: [...groups].map(([title, measures]) => ({ title, measures }))
        },
        site,
        slug: raw.slug,
        legacyUrl: raw.sourceUrl,
        isFeatured: raw.isFeatured ?? false,
        position,
        isPublished: raw.state === 'Publicado',
        // The first one is the main category: the most specific.
        categorySlugs: unique(product.categories).sort(
            (a, b) => Number(parents.has(`${site}/${b}`)) - Number(parents.has(`${site}/${a}`))
        ),
        lineSlugs: [
            ...(product.line === null ? [] : [toSlug({ text: product.line })]),
            ...readOpeningLines(product)
        ],
        models: product.models.map(({ code, title, raw: texts, measures }, index) => ({
            code,
            name: title,
            // «texto» is the label of a line without measures, which is already in the notes.
            measures: measures.filter(({ label }) => label !== 'texto').map(toMeasure),
            notes: texts.join('\n').trim() || null,
            position: index
        })),
        finishSlugs: finishSlugs.length > 0 ? finishSlugs : colorSlugs,
        isCombination: finishSlugs.length > 0,
        attributes: choicesOf(product).map(({ name, values }) => ({
            key: toSlug({ text: name }),
            options: values.map((text) => toSlug({ text }))
        })),
        imageUrls: unique(product.mediaUrls),
        documentUrls: unique(product.documentUrls)
    };
}

/**
 * Catalog of the old site with the shapes of the API. Products repeated in both catalogs stay
 * apart, prices are not loaded and no combination is made up: the client has to confirm them.
 */
export function planCatalog({ manifests }: { readonly manifests: Manifests }): CatalogPlan {
    const parents = readParents(manifests);
    const finishes = planFinishes(manifests);
    const raws = new Map(manifests.rawProducts.map((raw) => [raw.sourceUrl, raw]));
    const lines = unique(manifests.products.flatMap(({ line }) => (line === null ? [] : [line])));
    return {
        categories: planCategories(manifests),
        lines: [
            ...lines.map((name) => ({
                name,
                slug: toSlug({ text: name }),
                // Those of the products that were published in it.
                sites: SITES.filter((site) =>
                    manifests.products.some(
                        ({ line, catalog }) => line === name && catalog === site
                    )
                )
            })),
            ...OPENING_LINES.map((line) => ({
                ...line,
                sites: ['institutional' as const]
            }))
        ],
        finishes,
        attributes: planAttributes(manifests),
        products: manifests.products.map((product, position) => {
            const raw = raws.get(product.sourceUrl);
            if (raw === undefined) throw new Error(`Missing raw product: ${product.sourceUrl}`);
            return planProduct({ product, raw, position, parents, finishes });
        })
    };
}
