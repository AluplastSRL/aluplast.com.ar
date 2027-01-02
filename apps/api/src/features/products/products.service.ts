import {
    type Database,
    mediaAssets,
    productAttributeValues,
    productFinishes,
    productLines,
    productMedia,
    productModels,
    productPublications,
    productRelations,
    products,
    productVariants,
    publicationCategories,
    variantFinishes
} from '@repo/db';
import type {
    ProductAdminListQuery,
    ProductAdminResponse,
    ProductInsert,
    ProductUpdate
} from '@repo/schemas';
import { and, asc, count, desc, eq, exists, inArray, isNotNull, isNull } from 'drizzle-orm';
import { diffRows, lastName, recordAudit } from '../../core/audit.ts';
import { containsText, firstOr404, pageWindow } from '../../core/query.ts';
import { toAdminMedia } from '../media/media.service.ts';
import { loadCovers } from './product-cards.ts';

export interface ProductChange {
    readonly db: Database;
    readonly actorId: string;
    readonly id: string;
}

interface Scope {
    readonly db: Database;
    readonly apiUrl: string;
}

const SORTS = {
    name: asc(products.name),
    '-name': desc(products.name),
    updatedAt: asc(products.updatedAt),
    '-updatedAt': desc(products.updatedAt)
} as const;

/**
 * Locks a product. Its parts are changed only while holding this lock. It lets other
 * products be related to this one, so two crossed relations do not block each other.
 */
export async function lockProduct({
    db,
    id,
    isDeleted = false
}: {
    readonly db: Database;
    readonly id: string;
    readonly isDeleted?: boolean;
}) {
    return firstOr404(
        await db
            .select()
            .from(products)
            .where(
                and(
                    eq(products.id, id),
                    isDeleted ? isNotNull(products.deletedAt) : isNull(products.deletedAt)
                )
            )
            .for('no key update')
    );
}

/** Lists the products of the panel with their state in each site. */
export async function listProducts({
    db,
    apiUrl,
    query
}: Scope & { readonly query: ProductAdminListQuery }) {
    const { site, status, categoryId, lineId } = query;
    const hasPublicationFilter = site ?? status ?? categoryId;
    const publications = db
        .select({ id: productPublications.id })
        .from(productPublications)
        .where(
            and(
                eq(productPublications.productId, products.id),
                site && eq(productPublications.site, site),
                status && eq(productPublications.status, status),
                categoryId === undefined
                    ? undefined
                    : exists(
                          db
                              .select({ id: publicationCategories.categoryId })
                              .from(publicationCategories)
                              .where(
                                  and(
                                      eq(
                                          publicationCategories.publicationId,
                                          productPublications.id
                                      ),
                                      eq(publicationCategories.categoryId, categoryId)
                                  )
                              )
                      )
            )
        );
    const inLine = db
        .select({ id: productLines.id })
        .from(productLines)
        .where(and(eq(productLines.productId, products.id), eq(productLines.lineId, lineId ?? '')));
    const where = and(
        query.deleted === true ? isNotNull(products.deletedAt) : isNull(products.deletedAt),
        containsText({ columns: [products.name], text: query.q }),
        hasPublicationFilter === undefined ? undefined : exists(publications),
        lineId === undefined ? undefined : exists(inLine)
    );
    const { limit, offset } = pageWindow(query);
    const [rows, [total]] = await Promise.all([
        db
            .select()
            .from(products)
            .where(where)
            .orderBy(SORTS[query.sort], asc(products.id))
            .limit(limit)
            .offset(offset),
        db.select({ value: count() }).from(products).where(where)
    ]);
    const ids = rows.map((row) => row.id);
    const [covers, present] = await Promise.all([
        loadCovers({ db, apiUrl, productIds: ids, onlyVisible: false }),
        db
            .select()
            .from(productPublications)
            .where(inArray(productPublications.productId, ids))
            .orderBy(asc(productPublications.site))
    ]);
    return {
        items: rows.map(({ id, name, createdAt, updatedAt, deletedAt }) => ({
            id,
            name,
            createdAt,
            updatedAt,
            deletedAt,
            cover: covers.get(id)?.[0] ?? null,
            publications: present
                .filter((publication) => publication.productId === id)
                .map((publication) => ({
                    site: publication.site,
                    slug: publication.slug,
                    status: publication.status
                }))
        })),
        total: total?.value ?? 0,
        page: query.page,
        pageSize: query.pageSize
    };
}

/** Loads the parts of a product as rows, in their order. */
export async function loadParts({ db, id }: { readonly db: Database; readonly id: string }) {
    const [publications, categories, lines, models, variants, finishesOfVariants] =
        await Promise.all([
            db
                .select()
                .from(productPublications)
                .where(eq(productPublications.productId, id))
                .orderBy(asc(productPublications.site)),
            db
                .select({
                    publicationId: publicationCategories.publicationId,
                    categoryId: publicationCategories.categoryId
                })
                .from(publicationCategories)
                .innerJoin(
                    productPublications,
                    eq(productPublications.id, publicationCategories.publicationId)
                )
                .where(eq(productPublications.productId, id))
                .orderBy(asc(publicationCategories.position)),
            db
                .select()
                .from(productLines)
                .where(eq(productLines.productId, id))
                .orderBy(asc(productLines.position), asc(productLines.id)),
            db
                .select()
                .from(productModels)
                .where(eq(productModels.productId, id))
                .orderBy(asc(productModels.position), asc(productModels.name)),
            db
                .select()
                .from(productVariants)
                .where(eq(productVariants.productId, id))
                .orderBy(asc(productVariants.position), asc(productVariants.createdAt)),
            db
                .select({
                    variantId: variantFinishes.variantId,
                    finishId: variantFinishes.finishId
                })
                .from(variantFinishes)
                .innerJoin(productVariants, eq(productVariants.id, variantFinishes.variantId))
                .where(eq(productVariants.productId, id))
                .orderBy(asc(variantFinishes.kind))
        ]);
    const [finishes, attributes, media, relations] = await Promise.all([
        db
            .select()
            .from(productFinishes)
            .where(eq(productFinishes.productId, id))
            .orderBy(asc(productFinishes.id)),
        db
            .select()
            .from(productAttributeValues)
            .where(eq(productAttributeValues.productId, id))
            .orderBy(asc(productAttributeValues.attributeId), asc(productAttributeValues.id)),
        db
            .select()
            .from(productMedia)
            .where(eq(productMedia.productId, id))
            .orderBy(asc(productMedia.position)),
        db
            .select()
            .from(productRelations)
            .where(eq(productRelations.productId, id))
            .orderBy(asc(productRelations.position))
    ]);
    return {
        publications: publications.map((publication) => ({
            ...publication,
            categoryIds: categories
                .filter((row) => row.publicationId === publication.id)
                .map((row) => row.categoryId)
        })),
        lines,
        models,
        variants: variants.map((variant) => ({
            ...variant,
            finishIds: finishesOfVariants
                .filter((row) => row.variantId === variant.id)
                .map((row) => row.finishId)
        })),
        finishes,
        attributes,
        media,
        relations
    };
}

export type ProductParts = Awaited<ReturnType<typeof loadParts>>;

/** Everything the product editor needs, also for a product in the trash. */
export async function getProduct({
    db,
    apiUrl,
    id
}: Scope & { readonly id: string }): Promise<ProductAdminResponse> {
    const [rows, parts, assets] = await Promise.all([
        db.select().from(products).where(eq(products.id, id)),
        loadParts({ db, id }),
        db
            .select({ asset: mediaAssets })
            .from(productMedia)
            .innerJoin(mediaAssets, eq(mediaAssets.id, productMedia.mediaId))
            .where(eq(productMedia.productId, id))
    ]);
    const assetById = new Map(assets.map(({ asset }) => [asset.id, asset]));
    return {
        ...firstOr404(rows),
        ...parts,
        media: parts.media.flatMap((item) => {
            const media = assetById.get(item.mediaId);
            return media === undefined ? [] : [{ ...item, asset: toAdminMedia({ apiUrl, media }) }];
        })
    };
}

/** Creates a product that belongs to no site yet. */
export async function createProduct({
    db,
    actorId,
    input
}: Omit<ProductChange, 'id'> & { readonly input: ProductInsert }): Promise<string> {
    return db.transaction(async (tx) => {
        const { id } = firstOr404(await tx.insert(products).values(input).returning());
        await recordAudit({ db: tx, actorId, action: 'create', entity: 'product', entityId: id });
        return id;
    });
}

/** Changes the data shared by both sites. */
export async function updateProduct({
    db,
    actorId,
    id,
    input
}: ProductChange & { readonly input: ProductUpdate }): Promise<void> {
    await db.transaction(async (tx) => {
        const before = await lockProduct({ db: tx, id });
        const after = firstOr404(
            await tx.update(products).set(input).where(eq(products.id, id)).returning()
        );
        await recordAudit({
            db: tx,
            actorId,
            action: 'update',
            entity: 'product',
            entityId: id,
            changes: diffRows({ before, after })
        });
    });
}

/**
 * Moves a product to the trash, takes it out or deletes it. In the trash it is hidden in
 * both sites; when restored nothing is public by surprise.
 */
export async function changeProductTrash({
    db,
    actorId,
    id,
    action
}: ProductChange & { readonly action: 'delete' | 'restore' | 'purge' }): Promise<void> {
    await db.transaction(async (tx) => {
        const { name } = await lockProduct({ db: tx, id, isDeleted: action !== 'delete' });
        if (action === 'purge') {
            await tx.delete(products).where(eq(products.id, id));
        } else {
            const deletedAt = action === 'delete' ? new Date().toISOString() : null;
            await tx.update(products).set({ deletedAt }).where(eq(products.id, id));
        }
        if (action === 'restore') {
            await tx
                .update(productPublications)
                .set({ status: 'archived' })
                .where(
                    and(
                        eq(productPublications.productId, id),
                        eq(productPublications.status, 'published')
                    )
                );
        }
        await recordAudit({
            db: tx,
            actorId,
            action,
            entity: 'product',
            entityId: id,
            changes: action === 'purge' ? lastName(name) : null
        });
    });
}
