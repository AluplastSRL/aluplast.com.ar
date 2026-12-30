import { z } from 'zod';

/** Public catalogs of the legacy site. */
export const catalogSchema = z.enum(['institutional', 'design']);
/** Catalog identifier. */
export type Catalog = z.infer<typeof catalogSchema>;

const isoDate = z.iso.datetime();
const sha256 = z.string().regex(/^[0-9a-f]{64}$/);
const labelledValues = z.object({ name: z.string(), values: z.array(z.string()) });

/** Kinds of public URL found on the legacy site. */
export const urlKindSchema = z.enum([
    'home',
    'page',
    'product',
    'category',
    'catalog',
    'project',
    'project_type',
    'news'
]);
/** URL kind. */
export type UrlKind = z.infer<typeof urlKindSchema>;

/** One line of `urls.jsonl`. */
export const urlRecordSchema = z.object({
    url: z.url(),
    canonicalUrl: z.url().nullable(),
    aliasOf: z.url().nullable(),
    kind: urlKindSchema,
    httpStatus: z.number().int(),
    redirectedTo: z.string().nullable(),
    title: z.string().nullable(),
    inSitemap: z.boolean(),
    discoveredFrom: z.string(),
    fetchedAt: isoDate,
    sourceHash: sha256,
    issues: z.array(z.string())
});
/** URL inventory record. */
export type UrlRecord = z.infer<typeof urlRecordSchema>;

/** Attribute group exactly as published. */
export const attributeGroupSchema = z.object({
    group: z.string(),
    entries: z.array(labelledValues)
});
/** Attribute group. */
export type AttributeGroup = z.infer<typeof attributeGroupSchema>;

/** One line of `products.raw.jsonl`: published values, without interpretation. */
export const rawProductSchema = z.object({
    sourceUrl: z.url(),
    canonicalUrl: z.url().nullable(),
    catalog: catalogSchema,
    legacyId: z.number().int(),
    slug: z.string(),
    name: z.string(),
    state: z.string().nullable(),
    isOffer: z.boolean().nullable(),
    isFeatured: z.boolean().nullable(),
    descriptionHtml: z.string().nullable(),
    descriptionText: z.string().nullable(),
    categories: z.array(z.object({ slug: z.string(), label: z.string() })),
    attributeGroups: z.array(attributeGroupSchema),
    featureItems: z.array(z.object({ title: z.string(), text: z.string() })),
    featureSpecs: z.array(z.string()),
    images: z.array(
        z.object({ url: z.string(), position: z.number(), originalName: z.string().nullable() })
    ),
    documents: z.array(z.object({ url: z.string(), name: z.string().nullable() })),
    searchIndexPrice: z
        .object({ price: z.union([z.number(), z.string()]), currency: z.string().nullable() })
        .nullable(),
    legacyCreatedAt: z.string().nullable(),
    legacyUpdatedAt: z.string().nullable(),
    extractedAt: isoDate,
    sourceHash: sha256
});
/** Raw product. */
export type RawProduct = z.infer<typeof rawProductSchema>;

/** A measurement read from published text. `raw` always keeps the original. */
export const measureSchema = z.object({
    label: z.string(),
    kind: z.enum(['range', 'set', 'unparsed']),
    min: z.number().nullable(),
    max: z.number().nullable(),
    values: z.array(z.number()).nullable(),
    unit: z.enum(['mm', 'cm']).nullable(),
    raw: z.string()
});
/** Measurement. */
export type Measure = z.infer<typeof measureSchema>;

/** One line of `products.normalized.jsonl`: a candidate for human review. */
export const normalizedProductSchema = z.object({
    sourceUrl: z.url(),
    canonicalUrl: z.url().nullable(),
    catalog: catalogSchema,
    categories: z.array(z.string()),
    title: z.string(),
    line: z.string().nullable(),
    description: z.string().nullable(),
    features: z.array(z.object({ title: z.string().nullable(), text: z.string() })),
    specifications: z.array(
        z.object({ group: z.string(), name: z.string(), measure: measureSchema })
    ),
    models: z.array(
        z.object({
            code: z.string().nullable(),
            title: z.string(),
            raw: z.array(z.string()),
            measures: z.array(measureSchema)
        })
    ),
    options: z.array(labelledValues),
    priceRaw: z.string().nullable(),
    mediaUrls: z.array(z.url()),
    documentUrls: z.array(z.url()),
    extractedAt: isoDate,
    sourceHash: sha256,
    issues: z.array(z.string()),
    status: z.enum(['pending_review'])
});
/** Normalized product candidate. */
export type NormalizedProduct = z.infer<typeof normalizedProductSchema>;

/** One line of `content.jsonl`. */
export const contentRecordSchema = z.object({
    type: z.enum(['page', 'category', 'project', 'news', 'branch', 'partner', 'finish', 'contact']),
    sourceUrl: z.url(),
    title: z.string(),
    data: z.record(z.string(), z.unknown()),
    mediaUrls: z.array(z.url()),
    issues: z.array(z.string()),
    extractedAt: isoDate,
    sourceHash: sha256
});
/** Non-product content. */
export type ContentRecord = z.infer<typeof contentRecordSchema>;

/** One line of `assets.jsonl`. Assets are referenced, never downloaded. */
export const assetRecordSchema = z.object({
    url: z.url(),
    type: z.enum(['image', 'video', 'document']),
    usedBy: z.array(z.url()),
    originalName: z.string().nullable(),
    verified: z.literal(false)
});
/** Asset reference. */
export type AssetRecord = z.infer<typeof assetRecordSchema>;

/** One line of `errors.jsonl`. */
export const errorRecordSchema = z.object({
    url: z.string(),
    stage: z.enum(['fetch', 'parse', 'validate']),
    httpStatus: z.number().int().nullable(),
    message: z.string(),
    attempts: z.number().int(),
    at: isoDate
});
/** Extraction error. */
export type ErrorRecord = z.infer<typeof errorRecordSchema>;
