import { parse } from 'node-html-parser';
import { z } from 'zod';
import { extractFlightStream, readJsonAfter, readTextRows, resolveTextRef } from './flight.ts';
import { type AttributeGroup, type RawProduct, rawProductSchema } from './schemas.ts';
import { sha256 } from './store.ts';
import { catalogOf, toAssetUrl } from './urls.ts';

const text = z
    .string()
    .nullish()
    .transform((value) => value ?? null);
const flag = z
    .boolean()
    .nullish()
    .transform((value) => value ?? null);

const payloadSchema = z.object({
    id: z.number().int(),
    slug: z.string(),
    name: z.string(),
    description: text,
    sanitizedDescription: text,
    state: text,
    is_offer: flag,
    is_featured: flag,
    created_at: text,
    updated_at: text,
    categories: z.array(z.object({ slug: z.string(), label: z.string() })).default([]),
    images: z
        .array(z.object({ url: text, s3Url: text, position: z.number(), storageKey: text }))
        .default([]),
    documents: z.array(z.object({ url: text, s3Url: text, safeName: text })).default([]),
    product_features: z
        .object({
            items: z.array(z.object({ title: z.string(), text: z.string() })).nullish(),
            specs: z.array(z.string()).nullish()
        })
        .nullish()
});

const attributeGroupsSchema = z.array(
    z.object({
        categoryName: z.string(),
        attributesByName: z.array(
            z.object({ name: z.string(), attributes: z.array(z.object({ value: z.string() })) })
        )
    })
);

/** Page metadata shared by every kind of page. */
export interface PageMeta {
    readonly title: string | null;
    readonly canonicalUrl: string | null;
}

/** Collapses whitespace, including non-breaking spaces. */
export const cleanText = ({ value }: { readonly value: string }): string =>
    value.replace(/[\s\u00a0]+/g, ' ').trim();

/** Converts published HTML to plain text. */
export const htmlToText = ({ html }: { readonly html: string }): string =>
    cleanText({ value: parse(html.replace(/<\/(p|li|h\d|div)>|<br\s*\/?>/g, ' $&')).text });

/** Reads title and canonical URL from the document head. */
export const parsePageMeta = ({ html }: { readonly html: string }): PageMeta => {
    const root = parse(html);
    const title = root.querySelector('title')?.text;
    return {
        title: title === undefined ? null : cleanText({ value: title }),
        canonicalUrl: root.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null
    };
};

const parseAttributeGroups = ({ stream }: { readonly stream: string }): AttributeGroup[] => {
    const at = stream.search(/"attributes":\[\[\{"categoryId"/);
    if (at < 0) {
        return [];
    }
    const lists = z
        .array(z.unknown())
        .parse(readJsonAfter({ stream: stream.slice(at), marker: '"attributes":' }));
    return attributeGroupsSchema.parse(lists[0]).map((group) => ({
        group: group.categoryName,
        entries: group.attributesByName.map((entry) => ({
            name: entry.name,
            values: entry.attributes.map((attribute) => attribute.value)
        }))
    }));
};

/** Extracts the product published on a page. Throws when it has no product payload. */
export const parseProductPage = (input: {
    readonly url: string;
    readonly html: string;
    readonly fetchedAt: string;
}): RawProduct => {
    const { url, html, fetchedAt } = input;
    const stream = extractFlightStream({ html });
    const found = readJsonAfter({ stream, marker: '"product":' });
    if (found === null) {
        throw new Error('Page has no product payload');
    }
    const payload = payloadSchema.parse(found);
    const rows = readTextRows({ stream });
    const descriptionHtml = resolveTextRef({ rows, value: payload.description });
    const sanitized = resolveTextRef({ rows, value: payload.sanitizedDescription });
    const descriptionText =
        descriptionHtml === null ? sanitized : htmlToText({ html: descriptionHtml });

    return rawProductSchema.parse({
        sourceUrl: url,
        canonicalUrl: parsePageMeta({ html }).canonicalUrl,
        catalog: catalogOf({ url }),
        legacyId: payload.id,
        slug: payload.slug,
        name: payload.name,
        state: payload.state,
        isOffer: payload.is_offer,
        isFeatured: payload.is_featured,
        descriptionHtml,
        descriptionText: descriptionText === '' ? null : descriptionText,
        categories: payload.categories.map(({ slug, label }) => ({ slug, label })),
        attributeGroups: parseAttributeGroups({ stream }),
        featureItems: payload.product_features?.items ?? [],
        featureSpecs: payload.product_features?.specs ?? [],
        images: payload.images.flatMap((image) => {
            const src = image.s3Url ?? image.url;
            return src === null
                ? []
                : [
                      {
                          url: toAssetUrl({ src }),
                          position: image.position,
                          originalName: image.storageKey
                      }
                  ];
        }),
        documents: payload.documents.flatMap((document) => {
            const src = document.s3Url ?? document.url;
            return src === null ? [] : [{ url: toAssetUrl({ src }), name: document.safeName }];
        }),
        searchIndexPrice: null,
        legacyCreatedAt: payload.created_at,
        legacyUpdatedAt: payload.updated_at,
        extractedAt: fetchedAt,
        sourceHash: sha256({ text: html })
    });
};
