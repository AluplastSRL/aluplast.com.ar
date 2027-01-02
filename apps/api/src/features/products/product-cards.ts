import {
    categories,
    type Database,
    lines,
    mediaAssets,
    productLines,
    productMedia,
    productPublications,
    products,
    productVariants,
    publicationCategories
} from '@repo/db';
import type { CategoryRef, MediaPublic, Money, ProductCard, Site } from '@repo/schemas';
import { and, asc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { toPublicMedia } from '../media/media.service.ts';

interface Scope {
    readonly db: Database;
    readonly apiUrl: string;
}

const parents = alias(categories, 'parent_categories');

/** Conditions of a product that visitors of a site can see. */
export const isProductVisible = ({ site }: { readonly site: Site }) =>
    and(
        eq(productPublications.site, site),
        eq(productPublications.status, 'published'),
        isNull(products.deletedAt)
    );

/** Conditions of a line that visitors can see. */
export const isLineVisible = and(eq(lines.status, 'published'), isNull(lines.deletedAt));

/**
 * First two images of the gallery of each product: the first one is its cover. Visitors do not
 * see the photos of a hidden line or variant; the panel does.
 */
export async function loadCovers({
    db,
    apiUrl,
    productIds,
    onlyVisible
}: Scope & {
    readonly productIds: readonly string[];
    readonly onlyVisible: boolean;
}): Promise<ReadonlyMap<string, readonly MediaPublic[]>> {
    const rows = await db
        .select({ productId: productMedia.productId, media: mediaAssets })
        .from(productMedia)
        .innerJoin(mediaAssets, eq(mediaAssets.id, productMedia.mediaId))
        .leftJoin(productLines, eq(productLines.id, productMedia.productLineId))
        .leftJoin(lines, eq(lines.id, productLines.lineId))
        .leftJoin(productVariants, eq(productVariants.id, productMedia.variantId))
        .where(
            and(
                inArray(productMedia.productId, [...productIds]),
                eq(productMedia.role, 'gallery'),
                eq(mediaAssets.kind, 'image'),
                onlyVisible
                    ? and(
                          or(isNull(productMedia.productLineId), isLineVisible),
                          or(isNull(productMedia.variantId), isVariantVisible)
                      )
                    : undefined
            )
        )
        .orderBy(asc(productMedia.productId), asc(productMedia.position));
    const covers = new Map<string, MediaPublic[]>();
    for (const { productId, media } of rows) {
        const found = covers.get(productId) ?? [];
        // The same photo can be in several lines.
        if (found.length === 2 || found.some(({ id }) => id === media.id)) continue;
        covers.set(productId, [...found, toPublicMedia({ apiUrl, media })]);
    }
    return covers;
}

/** Visible categories of each publication. A hidden parent hides its children. */
export async function loadCategoryRefs({
    db,
    publicationIds
}: {
    readonly db: Database;
    readonly publicationIds: readonly string[];
}): Promise<ReadonlyMap<string, CategoryRef[]>> {
    const rows = await db
        .select({
            publicationId: publicationCategories.publicationId,
            id: categories.id,
            name: categories.name,
            slug: categories.slug,
            parentId: categories.parentId
        })
        .from(publicationCategories)
        .innerJoin(categories, eq(categories.id, publicationCategories.categoryId))
        .leftJoin(parents, eq(parents.id, categories.parentId))
        .where(
            and(
                inArray(publicationCategories.publicationId, [...publicationIds]),
                isCategoryVisible
            )
        )
        .orderBy(asc(publicationCategories.position));
    const refs = new Map<string, CategoryRef[]>();
    for (const { publicationId, ...ref } of rows) {
        refs.set(publicationId, [...(refs.get(publicationId) ?? []), ref]);
    }
    return refs;
}

/** Requires a left join with `parents`. */
export const isCategoryVisible = and(
    eq(categories.status, 'published'),
    isNull(categories.deletedAt),
    or(isNull(categories.parentId), and(eq(parents.status, 'published'), isNull(parents.deletedAt)))
);
export const parentCategories = parents;

/** Lowest price that a visitor can order. Different currencies cannot be compared. */
export function lowestPrice(
    variants: readonly { readonly priceAmount: number | null; readonly currency: string | null }[]
): Money | null {
    const prices = variants.flatMap(({ priceAmount, currency }) =>
        priceAmount === null || currency === null
            ? []
            : [{ amount: priceAmount, currency: currency as Money['currency'] }]
    );
    if (new Set(prices.map((price) => price.currency)).size !== 1) return null;
    return prices.reduce((lowest, price) => (price.amount < lowest.amount ? price : lowest));
}

export interface CardSource {
    readonly publicationId: string;
    readonly productId: string;
    readonly name: string;
    readonly slug: string;
    readonly isFeatured: boolean;
    readonly showsPrice: boolean;
}

/** Columns that a query must select to build cards. */
export const cardColumns = {
    publicationId: productPublications.id,
    productId: products.id,
    name: products.name,
    slug: productPublications.slug,
    isFeatured: productPublications.isFeatured,
    showsPrice: products.showsPrice
};

/** Completes the cards of a list, in the same order. */
export async function buildCards({
    db,
    apiUrl,
    sources
}: Scope & { readonly sources: readonly CardSource[] }): Promise<ProductCard[]> {
    if (sources.length === 0) return [];
    const productIds = sources.map((source) => source.productId);
    const priced = sources.filter((source) => source.showsPrice).map((source) => source.productId);
    const [covers, categoryRefs, lineRows, variants] = await Promise.all([
        loadCovers({ db, apiUrl, productIds, onlyVisible: true }),
        loadCategoryRefs({ db, publicationIds: sources.map((source) => source.publicationId) }),
        db
            .select({
                productId: productLines.productId,
                id: lines.id,
                name: lines.name,
                slug: lines.slug
            })
            .from(productLines)
            .innerJoin(lines, eq(lines.id, productLines.lineId))
            .where(and(inArray(productLines.productId, productIds), isLineVisible))
            .orderBy(asc(productLines.position), asc(lines.position)),
        db
            .select({
                productId: productVariants.productId,
                priceAmount: productVariants.priceAmount,
                currency: productVariants.currency
            })
            .from(productVariants)
            .where(
                and(
                    inArray(productVariants.productId, priced),
                    eq(productVariants.availability, 'available'),
                    isVariantVisible
                )
            )
    ]);
    return sources.map(({ publicationId, productId, name, slug, isFeatured, showsPrice }) => ({
        id: productId,
        name,
        slug,
        isFeatured,
        cover: covers.get(productId)?.[0] ?? null,
        alternateCover: covers.get(productId)?.[1] ?? null,
        categories: categoryRefs.get(publicationId) ?? [],
        lines: lineRows
            .filter((line) => line.productId === productId)
            .map((line) => ({ id: line.id, name: line.name, slug: line.slug })),
        priceFrom: showsPrice
            ? lowestPrice(variants.filter((variant) => variant.productId === productId))
            : null
    }));
}

/** A variant is hidden while its line or one of its finishes is hidden. */
export const isVariantVisible = sql<boolean>`(
    not exists (
        select 1 from product_lines pl join lines l on l.id = pl.line_id
        where pl.id = ${productVariants.productLineId}
            and (l.status <> 'published' or l.deleted_at is not null)
    )
    and not exists (
        select 1 from variant_finishes vf join finishes f on f.id = vf.finish_id
        where vf.variant_id = ${productVariants.id}
            and (f.status <> 'published' or f.deleted_at is not null)
    )
)`;
