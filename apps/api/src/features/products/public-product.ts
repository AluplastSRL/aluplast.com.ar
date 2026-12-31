import {
    attributeDefinitions,
    attributeOptions,
    type Database,
    finishes,
    lines,
    mediaAssets,
    productAttributeValues,
    productPublications,
    productRelations,
    products,
    productVariants
} from '@repo/db';
import type { ProductAttributePublic, ProductPublicResponse, Site } from '@repo/schemas';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { firstOr404 } from '../../core/query.ts';
import { loadPublicMedia, toPublicMedia } from '../media/media.service.ts';
import {
    buildCards,
    cardColumns,
    isProductVisible,
    isVariantVisible,
    loadCategoryRefs
} from './product-cards.ts';
import { loadParts, type ProductParts } from './products.service.ts';

interface Scope {
    readonly db: Database;
    readonly apiUrl: string;
    readonly site: Site;
}

const attributeOrder = [
    asc(attributeDefinitions.position),
    asc(attributeDefinitions.name),
    asc(attributeOptions.position)
];

async function loadAttributes({
    db,
    productId
}: {
    readonly db: Database;
    readonly productId: string;
}): Promise<ProductAttributePublic[]> {
    const rows = await db
        .select({
            key: attributeDefinitions.key,
            name: attributeDefinitions.name,
            unit: attributeDefinitions.unit,
            option: attributeOptions.name,
            booleanValue: productAttributeValues.booleanValue,
            numberValue: productAttributeValues.numberValue
        })
        .from(productAttributeValues)
        .innerJoin(
            attributeDefinitions,
            eq(attributeDefinitions.id, productAttributeValues.attributeId)
        )
        .leftJoin(attributeOptions, eq(attributeOptions.id, productAttributeValues.optionId))
        .where(eq(productAttributeValues.productId, productId))
        .orderBy(...attributeOrder);
    const byKey = new Map<string, ProductAttributePublic>();
    for (const { key, name, unit, option, booleanValue, numberValue } of rows) {
        const value = option ?? booleanValue ?? numberValue;
        if (value === null) continue;
        const values = [...(byKey.get(key)?.values ?? []), value];
        byKey.set(key, { key, name, unit, values });
    }
    return [...byKey.values()];
}

async function loadRelated({
    db,
    apiUrl,
    site,
    productId
}: Scope & { readonly productId: string }) {
    const rows = await db
        .select({ kind: productRelations.kind, ...cardColumns })
        .from(productRelations)
        .innerJoin(products, eq(products.id, productRelations.relatedProductId))
        .innerJoin(productPublications, eq(productPublications.productId, products.id))
        .where(and(eq(productRelations.productId, productId), isProductVisible({ site })))
        .orderBy(asc(productRelations.position));
    const cards = await buildCards({ db, apiUrl, sources: rows });
    return cards.map((product, index) => ({
        kind: rows[index]?.kind ?? ('recommended' as const),
        product
    }));
}

/** Lines and finishes that a visitor can see, among the ones used by a product. */
async function loadVisibleReferences({
    db,
    parts
}: {
    readonly db: Database;
    readonly parts: ProductParts;
}) {
    const lineIds = parts.lines.map((line) => line.lineId);
    const finishIds = [
        ...parts.finishes.map((item) => item.finishId),
        ...parts.variants.flatMap((variant) => variant.finishIds)
    ];
    const [visibleLines, visibleFinishes] = await Promise.all([
        db
            .select()
            .from(lines)
            .where(
                and(
                    inArray(lines.id, lineIds),
                    eq(lines.status, 'published'),
                    isNull(lines.deletedAt)
                )
            ),
        db
            .select()
            .from(finishes)
            .where(
                and(
                    inArray(finishes.id, finishIds),
                    eq(finishes.status, 'published'),
                    isNull(finishes.deletedAt)
                )
            )
            .orderBy(asc(finishes.kind), asc(finishes.position), asc(finishes.name))
    ]);
    return { visibleLines, visibleFinishes };
}

/**
 * Builds a public product page. With `previewId` it shows that product in its current
 * state, even as a draft; the lines and finishes still have to be published.
 */
export async function getPublicProduct({
    db,
    apiUrl,
    site,
    ...target
}: Scope &
    (
        | { readonly slug: string; readonly previewId?: never }
        | { readonly previewId: string; readonly slug?: never }
    )): Promise<ProductPublicResponse> {
    const { product, publication } = firstOr404(
        await db
            .select({ product: products, publication: productPublications })
            .from(productPublications)
            .innerJoin(products, eq(products.id, productPublications.productId))
            .where(
                target.previewId === undefined
                    ? and(eq(productPublications.slug, target.slug), isProductVisible({ site }))
                    : and(
                          eq(products.id, target.previewId),
                          eq(productPublications.site, site),
                          isNull(products.deletedAt)
                      )
            )
    );
    const { id, showsPrice } = product;
    const parts = await loadParts({ db, id });
    const [references, categoryRefs, attributes, related, assets, visibleVariants] =
        await Promise.all([
            loadVisibleReferences({ db, parts }),
            loadCategoryRefs({ db, publicationIds: [publication.id] }),
            loadAttributes({ db, productId: id }),
            loadRelated({ db, apiUrl, site, productId: id }),
            db
                .select()
                .from(mediaAssets)
                .where(
                    inArray(
                        mediaAssets.id,
                        parts.media.map((item) => item.mediaId)
                    )
                ),
            db
                .select({ id: productVariants.id })
                .from(productVariants)
                .where(and(eq(productVariants.productId, id), isVariantVisible))
        ]);
    const covers = await loadPublicMedia({
        db,
        apiUrl,
        ids: [
            ...references.visibleLines.map((line) => line.coverMediaId),
            ...references.visibleFinishes.map((finish) => finish.swatchMediaId)
        ]
    });
    const cover = (mediaId: string | null) =>
        mediaId === null ? null : (covers.get(mediaId) ?? null);

    const visibleLines = new Map(references.visibleLines.map((line) => [line.id, line]));
    const visibleFinishes = new Map(references.visibleFinishes.map((item) => [item.id, item]));
    const variantIds = new Set(visibleVariants.map((variant) => variant.id));
    /** Public line of a part: `undefined` when it exists but visitors cannot see it. */
    const lineOf = (productLineId: string | null): string | null | undefined => {
        if (productLineId === null) return null;
        const lineId = parts.lines.find((line) => line.id === productLineId)?.lineId;
        return lineId !== undefined && visibleLines.has(lineId) ? lineId : undefined;
    };

    return {
        id,
        name: product.name,
        slug: publication.slug,
        description: product.description,
        features: product.features,
        specifications: product.specifications,
        requiresMeasures: product.requiresMeasures,
        showsPrice,
        categories: categoryRefs.get(publication.id) ?? [],
        lines: parts.lines.flatMap(({ lineId, description }) => {
            const line = visibleLines.get(lineId);
            if (line === undefined) return [];
            const { name, slug, tier } = line;
            return [
                {
                    id: lineId,
                    name,
                    slug,
                    tier,
                    // The text for this product is more specific than the one of the line.
                    description: description ?? line.description,
                    cover: cover(line.coverMediaId)
                }
            ];
        }),
        models: parts.models.map((model) => ({
            id: model.id,
            code: model.code,
            name: model.name,
            measures: model.measures,
            notes: model.notes
        })),
        variants: parts.variants
            .filter((variant) => variantIds.has(variant.id))
            .map((variant) => {
                const { priceAmount, currency } = variant;
                const hasPrice = showsPrice && priceAmount !== null && currency !== null;
                return {
                    id: variant.id,
                    name: variant.name,
                    lineId: lineOf(variant.productLineId) ?? null,
                    availability: variant.availability,
                    finishes: variant.finishIds.flatMap((finishId) => {
                        const finish = visibleFinishes.get(finishId);
                        return finish === undefined ? [] : [{ id: finishId, kind: finish.kind }];
                    }),
                    price: hasPrice ? { amount: priceAmount, currency } : null,
                    taxIncluded: hasPrice ? variant.taxIncluded : null
                };
            }),
        finishes: [...visibleFinishes.values()].flatMap((finish) =>
            parts.finishes
                .filter((item) => item.finishId === finish.id)
                .flatMap((item) => {
                    const lineId = lineOf(item.productLineId);
                    if (lineId === undefined) return [];
                    const { kind, name, slug, series, details, colorHex } = finish;
                    const swatch = cover(finish.swatchMediaId);
                    return [
                        {
                            finish: {
                                id: finish.id,
                                kind,
                                name,
                                slug,
                                series,
                                details,
                                colorHex,
                                swatch
                            },
                            lineId
                        }
                    ];
                })
        ),
        attributes,
        media: parts.media.flatMap((item) => {
            const asset = assets.find((media) => media.id === item.mediaId);
            const lineId = lineOf(item.productLineId);
            const isHidden = item.variantId !== null && !variantIds.has(item.variantId);
            if (asset === undefined || lineId === undefined || isHidden) return [];
            const { role, variantId } = item;
            return [{ media: toPublicMedia({ apiUrl, media: asset }), role, lineId, variantId }];
        }),
        related,
        seoTitle: publication.seoTitle,
        seoDescription: publication.seoDescription,
        updatedAt: [product.updatedAt, publication.updatedAt].sort().at(-1) ?? product.updatedAt
    };
}
