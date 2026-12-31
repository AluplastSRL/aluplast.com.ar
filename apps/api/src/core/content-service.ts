import type { Database } from '@repo/db';
import type { AuditEntity, PageKind, PublicationStatus, Site } from '@repo/schemas';
import { buildPagePath } from '@repo/schemas';
import { and, asc, count, eq, inArray, isNotNull, isNull, type SQL } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { claimAddress, moveAddress, sitesOf } from '../features/redirects/page-address.ts';
import { diffRows, lastName, recordAudit } from './audit.ts';
import { ApiError } from './errors.ts';
import { containsText, firstOr404, lastPosition, pageWindow } from './query.ts';

/** Table with status and trash. */
export type ContentTable = PgTable & {
    readonly id: PgColumn;
    readonly status: PgColumn;
    readonly deletedAt: PgColumn;
    readonly position?: PgColumn;
    readonly publishedAt?: PgColumn;
};

export interface ContentRow {
    readonly id: string;
    readonly status: PublicationStatus;
    readonly deletedAt: string | null;
    readonly site?: Site;
    readonly slug?: string | null;
    readonly publishedAt?: string | null;
}

export interface ContentQuery {
    readonly page: number;
    readonly pageSize: number;
    readonly q?: string | undefined;
    readonly deleted?: boolean | undefined;
}

type Values = Readonly<Record<string, unknown>>;

/** Fields that name a row, according to its kind. */
const NAME_FIELDS = ['name', 'title', 'question'] as const;

/** What changes between one kind of content and another. */
export interface ContentDefinition<TRow extends ContentRow, TQuery extends ContentQuery> {
    readonly table: ContentTable;
    readonly entity: AuditEntity;
    readonly searchColumns: readonly PgColumn[];
    readonly orderBy: readonly (PgColumn | SQL)[];
    /** Present when each row has its own page, so its address needs redirects. */
    readonly pageKind?: PageKind;
    readonly filters?: (query: TQuery) => readonly (SQL | undefined)[];
    /** Personal data: the audit says that these fields changed, without their values. */
    readonly privateFields?: readonly string[];
    /** Checks rules that need the database. It runs inside the transaction. */
    readonly validate?: (input: {
        readonly db: Database;
        readonly values: Values;
        readonly before: TRow | null;
    }) => Promise<void>;
}

interface Change {
    readonly db: Database;
    readonly actorId: string;
    readonly id: string;
}

/**
 * Common life of the content: draft, published, archived, trash and permanent deletion.
 * Every change and its audit event are saved together.
 */
export function createContentService<TRow extends ContentRow, TQuery extends ContentQuery>(
    definition: ContentDefinition<TRow, TQuery>
) {
    const { table, entity, pageKind } = definition;

    /**
     * Locks the row, so simultaneous changes are applied one after the other. This kind of
     * lock lets other transactions insert rows that refer to it, which avoids deadlocks.
     */
    const lock = async ({
        db,
        id,
        isDeleted
    }: {
        readonly db: Database;
        readonly id: string;
        readonly isDeleted: boolean;
    }): Promise<TRow> => {
        const rows = await db
            .select()
            .from(table as PgTable)
            .where(
                and(
                    eq(table.id, id),
                    isDeleted ? isNotNull(table.deletedAt) : isNull(table.deletedAt)
                )
            )
            .for('no key update');
        return firstOr404(rows as TRow[]);
    };

    const save = async ({
        db,
        id,
        values
    }: {
        readonly db: Database;
        readonly id: string;
        readonly values: Values;
    }): Promise<TRow> => {
        const rows = await db.update(table).set(values).where(eq(table.id, id)).returning();
        return firstOr404(rows as TRow[]);
    };

    const list = async ({ db, query }: { readonly db: Database; readonly query: TQuery }) => {
        const where = and(
            query.deleted === true ? isNotNull(table.deletedAt) : isNull(table.deletedAt),
            containsText({ columns: definition.searchColumns, text: query.q }),
            ...(definition.filters?.(query) ?? [])
        );
        const { limit, offset } = pageWindow(query);
        const [items, [total]] = await Promise.all([
            db
                .select()
                .from(table as PgTable)
                .where(where)
                .orderBy(...definition.orderBy, asc(table.id))
                .limit(limit)
                .offset(offset),
            db
                .select({ value: count() })
                .from(table as PgTable)
                .where(where)
        ]);
        return {
            items: items as TRow[],
            total: total?.value ?? 0,
            page: query.page,
            pageSize: query.pageSize
        };
    };

    /** Finds a row, including the ones in the trash. */
    const get = async ({ db, id }: { readonly db: Database; readonly id: string }) => {
        const rows = await db
            .select()
            .from(table as PgTable)
            .where(eq(table.id, id))
            .limit(1);
        return firstOr404(rows as TRow[]);
    };

    const create = async ({
        db,
        actorId,
        values
    }: Omit<Change, 'id'> & { readonly values: Values }): Promise<TRow> =>
        db.transaction(async (tx) => {
            await definition.validate?.({ db: tx, values, before: null });
            const rows = await tx
                .insert(table)
                .values(
                    table.position === undefined
                        ? values
                        : { position: lastPosition({ column: table.position }), ...values }
                )
                .returning();
            const row = firstOr404(rows as unknown as TRow[]);
            await recordAudit({ db: tx, actorId, action: 'create', entity, entityId: row.id });
            return row;
        });

    const update = async ({
        db,
        actorId,
        id,
        values
    }: Change & { readonly values: Values }): Promise<TRow> =>
        db.transaction(async (tx) => {
            const before = await lock({ db: tx, id, isDeleted: false });
            await definition.validate?.({ db: tx, values, before });
            const after = await save({ db: tx, id, values });
            // Only a draft was never public: `restore` keeps that difference.
            if (
                pageKind !== undefined &&
                before.status !== 'draft' &&
                before.slug &&
                after.slug &&
                before.slug !== after.slug
            ) {
                await moveAddress({
                    db: tx,
                    actorId,
                    kind: pageKind,
                    site: before.site,
                    fromSlug: before.slug,
                    toSlug: after.slug
                });
            }
            const changes = diffRows({ before: before as object, after: after as object });
            for (const field of definition.privateFields ?? []) {
                if (field in changes) changes[field] = { from: null, to: null };
            }
            await recordAudit({
                db: tx,
                actorId,
                action: 'update',
                entity,
                entityId: id,
                changes
            });
            return after;
        });

    const setStatus = async ({
        db,
        actorId,
        id,
        status
    }: Change & { readonly status: 'published' | 'archived' }): Promise<TRow> =>
        db.transaction(async (tx) => {
            const before = await lock({ db: tx, id, isDeleted: false });
            if (before.status === status) return before;
            if (status === 'archived' && before.status === 'draft') {
                throw new ApiError({ code: 'conflict', message: 'A draft cannot be archived' });
            }
            const isPublishing = status === 'published';
            const after = await save({
                db: tx,
                id,
                values: {
                    status,
                    // The first publication date is kept, unless somebody chose another one.
                    ...(isPublishing && table.publishedAt !== undefined && !before.publishedAt
                        ? { publishedAt: new Date().toISOString() }
                        : {})
                }
            });
            if (isPublishing && pageKind !== undefined && after.slug) {
                await claimAddress({
                    db: tx,
                    actorId,
                    sites: sitesOf({ site: after.site }),
                    path: buildPagePath({ kind: pageKind, slug: after.slug })
                });
            }
            await recordAudit({
                db: tx,
                actorId,
                action: isPublishing ? 'publish' : 'archive',
                entity,
                entityId: id
            });
            return after;
        });

    const moveToTrash = async ({ db, actorId, id }: Change): Promise<TRow> =>
        db.transaction(async (tx) => {
            await lock({ db: tx, id, isDeleted: false });
            const row = await save({
                db: tx,
                id,
                values: { deletedAt: new Date().toISOString() }
            });
            await recordAudit({ db: tx, actorId, action: 'delete', entity, entityId: id });
            return row;
        });

    /**
     * Takes a row out of the trash, always hidden: publishing it again is a decision. What
     * was public comes back archived, so a new address still leaves its redirect.
     */
    const restore = async ({ db, actorId, id }: Change): Promise<TRow> =>
        db.transaction(async (tx) => {
            const before = await lock({ db: tx, id, isDeleted: true });
            const status = before.status === 'draft' ? 'draft' : 'archived';
            const row = await save({ db: tx, id, values: { deletedAt: null, status } });
            await recordAudit({ db: tx, actorId, action: 'restore', entity, entityId: id });
            return row;
        });

    /** Deletes a row of the trash for good. The database rejects it if it is in use. */
    const purge = async ({ db, actorId, id }: Change): Promise<TRow> =>
        db.transaction(async (tx) => {
            const row = await lock({ db: tx, id, isDeleted: true });
            await tx.delete(table).where(eq(table.id, id));
            const field = NAME_FIELDS.find(
                (name) => name in row && !definition.privateFields?.includes(name)
            );
            const name = field === undefined ? null : (row as ContentRow & Values)[field];
            await recordAudit({
                db: tx,
                actorId,
                action: 'purge',
                entity,
                entityId: id,
                changes: lastName(typeof name === 'string' ? name : null)
            });
            return row;
        });

    /** Saves the position of every listed row, from first to last. */
    const reorder = async ({
        db,
        actorId,
        ids
    }: Omit<Change, 'id'> & { readonly ids: readonly string[] }): Promise<void> =>
        db.transaction(async (tx) => {
            const found = await tx
                .select({ id: table.id })
                .from(table as PgTable)
                .where(and(inArray(table.id, [...ids]), isNull(table.deletedAt)))
                .orderBy(asc(table.id))
                .for('update');
            if (found.length !== ids.length) {
                throw new ApiError({ code: 'conflict', message: 'The list is out of date' });
            }
            for (const [position, id] of ids.entries()) {
                await tx.update(table).set({ position }).where(eq(table.id, id));
            }
            await recordAudit({
                db: tx,
                actorId,
                action: 'reorder',
                entity,
                entityId: null,
                changes: { ids: { from: null, to: ids } }
            });
        });

    return { list, get, lock, create, update, setStatus, moveToTrash, restore, purge, reorder };
}
