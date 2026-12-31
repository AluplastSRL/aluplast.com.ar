import { categories, type Database, productPublications, publicationCategories } from '@repo/db';
import type {
    ProductPublicationInsert,
    ProductPublicationUpdate,
    PublicationStatus,
    Site
} from '@repo/schemas';
import { buildPagePath } from '@repo/schemas';
import { and, asc, eq, inArray, isNull, or } from 'drizzle-orm';
import { diffRows, lastName, recordAudit } from '../../core/audit.ts';
import { ApiError, invalidField } from '../../core/errors.ts';
import { firstOr404 } from '../../core/query.ts';
import { claimAddress, moveAddress } from '../redirects/page-address.ts';
import { lockProduct, type ProductChange } from './products.service.ts';

type PublicationChange = ProductChange & { readonly site: Site };

async function findPublication({ db, id, site }: Omit<PublicationChange, 'actorId'>) {
    return firstOr404(
        await db
            .select()
            .from(productPublications)
            .where(and(eq(productPublications.productId, id), eq(productPublications.site, site)))
    );
}

async function categoryIdsOf({
    db,
    publicationId
}: {
    readonly db: Database;
    readonly publicationId: string;
}): Promise<string[]> {
    const rows = await db
        .select({ id: publicationCategories.categoryId })
        .from(publicationCategories)
        .where(eq(publicationCategories.publicationId, publicationId))
        .orderBy(asc(publicationCategories.position));
    return rows.map((row) => row.id);
}

/** Saves the categories of a publication. The first one is the main one. */
async function replaceCategories({
    db,
    publicationId,
    site,
    categoryIds
}: {
    readonly db: Database;
    readonly publicationId: string;
    readonly site: Site;
    readonly categoryIds: readonly string[];
}): Promise<void> {
    const current = db
        .select({ id: publicationCategories.categoryId })
        .from(publicationCategories)
        .where(eq(publicationCategories.publicationId, publicationId));
    const found = await db
        .select({ id: categories.id })
        .from(categories)
        .where(
            and(
                inArray(categories.id, [...categoryIds]),
                eq(categories.site, site),
                // One in the trash can stay where it was, but not be added.
                or(isNull(categories.deletedAt), inArray(categories.id, current))
            )
        )
        .for('share');
    if (found.length !== categoryIds.length) {
        throw invalidField({
            path: 'categoryIds',
            message: 'Must be existing categories of the same site'
        });
    }
    await db
        .delete(publicationCategories)
        .where(eq(publicationCategories.publicationId, publicationId));
    if (categoryIds.length > 0) {
        await db.insert(publicationCategories).values(
            categoryIds.map((categoryId, position) => ({
                publicationId,
                categoryId,
                site,
                position
            }))
        );
    }
}

/** Adds a product to a site as a draft. */
export async function addPublication({
    db,
    actorId,
    id,
    input: { categoryIds, ...values }
}: ProductChange & { readonly input: ProductPublicationInsert }): Promise<void> {
    await db.transaction(async (tx) => {
        await lockProduct({ db: tx, id });
        const publication = firstOr404(
            await tx
                .insert(productPublications)
                .values({ ...values, productId: id })
                .returning()
        );
        const { site } = values;
        await replaceCategories({ db: tx, publicationId: publication.id, site, categoryIds });
        await recordAudit({
            db: tx,
            actorId,
            action: 'create',
            entity: 'product_publication',
            entityId: publication.id
        });
    });
}

/** Edits a publication. A new address of a published page leaves its 301. */
export async function updatePublication({
    db,
    actorId,
    id,
    site,
    input: { categoryIds, ...values }
}: PublicationChange & { readonly input: ProductPublicationUpdate }): Promise<void> {
    await db.transaction(async (tx) => {
        await lockProduct({ db: tx, id });
        const before = await findPublication({ db: tx, id, site });
        const publicationId = before.id;
        const oldCategories = await categoryIdsOf({ db: tx, publicationId });
        const after = firstOr404(
            await tx
                .update(productPublications)
                .set({ ...values, updatedAt: new Date().toISOString() })
                .where(eq(productPublications.id, publicationId))
                .returning()
        );
        if (categoryIds !== undefined) {
            await replaceCategories({ db: tx, publicationId, site, categoryIds });
        }
        // The date tells that the address was public at some moment.
        if (before.publishedAt !== null && before.slug !== after.slug) {
            await moveAddress({
                db: tx,
                actorId,
                kind: 'product',
                site,
                fromSlug: before.slug,
                toSlug: after.slug
            });
        }
        await recordAudit({
            db: tx,
            actorId,
            action: 'update',
            entity: 'product_publication',
            entityId: publicationId,
            changes: diffRows({
                before: { ...before, categoryIds: oldCategories },
                after: { ...after, categoryIds: categoryIds ?? oldCategories }
            })
        });
    });
}

/** Publishes or hides a product in one site. */
export async function setPublicationStatus({
    db,
    actorId,
    id,
    site,
    status
}: PublicationChange & {
    readonly status: Exclude<PublicationStatus, 'draft'>;
}): Promise<void> {
    await db.transaction(async (tx) => {
        await lockProduct({ db: tx, id });
        const before = await findPublication({ db: tx, id, site });
        if (before.status === status) return;
        if (status === 'archived' && before.status === 'draft') {
            throw new ApiError({ code: 'conflict', message: 'A draft cannot be archived' });
        }
        if (status === 'published') {
            const path = buildPagePath({ kind: 'product', slug: before.slug });
            await claimAddress({ db: tx, actorId, sites: [site], path });
        }
        const publishedAt =
            status === 'published'
                ? (before.publishedAt ?? new Date().toISOString())
                : before.publishedAt;
        await tx
            .update(productPublications)
            .set({ status, publishedAt })
            .where(eq(productPublications.id, before.id));
        await recordAudit({
            db: tx,
            actorId,
            action: status === 'published' ? 'publish' : 'archive',
            entity: 'product_publication',
            entityId: before.id
        });
    });
}

/** Removes a product from a site. It must not be visible. */
export async function removePublication({
    db,
    actorId,
    id,
    site
}: PublicationChange): Promise<void> {
    await db.transaction(async (tx) => {
        const { name } = await lockProduct({ db: tx, id });
        const publication = await findPublication({ db: tx, id, site });
        if (publication.status === 'published') {
            throw new ApiError({ code: 'conflict', message: 'Archive the publication first' });
        }
        await tx.delete(productPublications).where(eq(productPublications.id, publication.id));
        await recordAudit({
            db: tx,
            actorId,
            action: 'delete',
            entity: 'product_publication',
            entityId: publication.id,
            changes: { ...lastName(name), site: { from: site, to: null } }
        });
    });
}
