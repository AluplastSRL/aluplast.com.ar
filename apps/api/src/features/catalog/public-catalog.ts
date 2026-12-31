import {
    categories,
    type Database,
    finishes,
    lines,
    productFinishes,
    productLines,
    productPublications,
    products,
    publicationCategories
} from '@repo/db';
import type {
    CategoryPublicResponse,
    FinishPublicResponse,
    LinePublicResponse,
    Site
} from '@repo/schemas';
import { and, asc, eq, exists, isNull, or } from 'drizzle-orm';
import { loadPublicMedia } from '../media/media.service.ts';
import {
    isCategoryVisible,
    isLineVisible,
    isProductVisible,
    parentCategories
} from '../products/product-cards.ts';

interface Scope {
    readonly db: Database;
    readonly apiUrl: string;
    readonly site: Site;
}

/** Visible categories. The count of a parent includes its children, without repeating. */
export async function listPublicCategories({
    db,
    apiUrl,
    site
}: Scope): Promise<CategoryPublicResponse[]> {
    const [rows, pairs] = await Promise.all([
        db
            .select({ category: categories })
            .from(categories)
            .leftJoin(parentCategories, eq(parentCategories.id, categories.parentId))
            .where(and(eq(categories.site, site), isCategoryVisible))
            .orderBy(asc(categories.position), asc(categories.name)),
        db
            .select({
                categoryId: publicationCategories.categoryId,
                productId: productPublications.productId
            })
            .from(publicationCategories)
            .innerJoin(
                productPublications,
                eq(productPublications.id, publicationCategories.publicationId)
            )
            .innerJoin(products, eq(products.id, productPublications.productId))
            .where(isProductVisible({ site }))
    ]);
    const visible = rows.map((row) => row.category);
    const media = await loadPublicMedia({
        db,
        apiUrl,
        ids: visible.map((category) => category.coverMediaId)
    });
    return visible.map((category) => {
        const ids = visible
            .filter(({ id, parentId }) => id === category.id || parentId === category.id)
            .map(({ id }) => id);
        const productIds = pairs
            .filter((pair) => ids.includes(pair.categoryId))
            .map((pair) => pair.productId);
        const { id, parentId, name, slug, description, isFeatured, coverMediaId } = category;
        const { seoTitle, seoDescription } = category;
        return {
            id,
            parentId,
            name,
            slug,
            description,
            isFeatured,
            cover: coverMediaId === null ? null : (media.get(coverMediaId) ?? null),
            productCount: new Set(productIds).size,
            seoTitle,
            seoDescription
        };
    });
}

/** Published lines that some visible product of the site offers. */
export async function listPublicLines({ db, apiUrl, site }: Scope): Promise<LinePublicResponse[]> {
    const used = db
        .select({ id: productLines.id })
        .from(productLines)
        .innerJoin(products, eq(products.id, productLines.productId))
        .innerJoin(productPublications, eq(productPublications.productId, products.id))
        .where(and(eq(productLines.lineId, lines.id), isProductVisible({ site })));
    const rows = await db
        .select()
        .from(lines)
        .where(and(eq(lines.status, 'published'), isNull(lines.deletedAt), exists(used)))
        .orderBy(asc(lines.position), asc(lines.name));
    const media = await loadPublicMedia({ db, apiUrl, ids: rows.map((row) => row.coverMediaId) });
    return rows.map(({ id, name, slug, tier, description, coverMediaId }) => ({
        id,
        name,
        slug,
        tier,
        description,
        cover: coverMediaId === null ? null : (media.get(coverMediaId) ?? null)
    }));
}

/** Published finishes that some visible product of the site offers. */
export async function listPublicFinishes({
    db,
    apiUrl,
    site
}: Scope): Promise<FinishPublicResponse[]> {
    const used = db
        .select({ id: productFinishes.id })
        .from(productFinishes)
        .innerJoin(products, eq(products.id, productFinishes.productId))
        .innerJoin(productPublications, eq(productPublications.productId, products.id))
        .leftJoin(productLines, eq(productLines.id, productFinishes.productLineId))
        .leftJoin(lines, eq(lines.id, productLines.lineId))
        .where(
            and(
                eq(productFinishes.finishId, finishes.id),
                or(isNull(productFinishes.productLineId), isLineVisible),
                isProductVisible({ site })
            )
        );
    const rows = await db
        .select()
        .from(finishes)
        .where(and(eq(finishes.status, 'published'), isNull(finishes.deletedAt), exists(used)))
        .orderBy(asc(finishes.kind), asc(finishes.position), asc(finishes.name));
    const media = await loadPublicMedia({ db, apiUrl, ids: rows.map((row) => row.swatchMediaId) });
    return rows.map(({ id, kind, name, slug, series, details, colorHex, swatchMediaId }) => ({
        id,
        kind,
        name,
        slug,
        series,
        details,
        colorHex,
        swatch: swatchMediaId === null ? null : (media.get(swatchMediaId) ?? null)
    }));
}
