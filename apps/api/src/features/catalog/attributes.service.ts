import {
    attributeDefinitions,
    attributeOptions,
    categoryAttributes,
    type Database
} from '@repo/db';
import type {
    AttributeAdminResponse,
    AttributeInsert,
    AttributeOptionInsert,
    AttributeOptionUpdate,
    AttributeUpdate,
    AuditAction
} from '@repo/schemas';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { diffRows, recordAudit } from '../../core/audit.ts';
import { ApiError, invalidField, notFound } from '../../core/errors.ts';
import { firstOr404, lastPosition } from '../../core/query.ts';
import { categoryService } from './catalog-content.ts';

interface Change {
    readonly db: Database;
    readonly actorId: string;
    readonly id: string;
}

/** Lists every attribute with its options. There are few, so there are no pages. */
export async function listAttributes({
    db,
    id
}: {
    readonly db: Database;
    readonly id?: string;
}): Promise<AttributeAdminResponse[]> {
    const [definitions, options] = await Promise.all([
        db
            .select()
            .from(attributeDefinitions)
            .where(id === undefined ? undefined : eq(attributeDefinitions.id, id))
            .orderBy(asc(attributeDefinitions.position), asc(attributeDefinitions.name)),
        db
            .select()
            .from(attributeOptions)
            .where(id === undefined ? undefined : eq(attributeOptions.attributeId, id))
            .orderBy(asc(attributeOptions.position), asc(attributeOptions.name))
    ]);
    return definitions.map((definition) => ({
        ...definition,
        options: options.filter((option) => option.attributeId === definition.id)
    }));
}

/** Finds one attribute with its options. */
export async function getAttribute({ db, id }: Omit<Change, 'actorId'>) {
    return firstOr404(await listAttributes({ db, id }));
}

/** Applies a change to an attribute and records the difference. */
async function changeAttribute({
    db,
    actorId,
    id,
    action = 'update',
    run
}: Change & {
    readonly action?: AuditAction;
    readonly run: (tx: Database) => Promise<unknown>;
}): Promise<AttributeAdminResponse> {
    return db.transaction(async (tx) => {
        firstOr404(
            await tx
                .select({ id: attributeDefinitions.id })
                .from(attributeDefinitions)
                .where(eq(attributeDefinitions.id, id))
                .for('update')
        );
        const before = await getAttribute({ db: tx, id });
        await run(tx);
        const [after] = await listAttributes({ db: tx, id });
        await recordAudit({
            db: tx,
            actorId,
            action,
            entity: 'attribute',
            entityId: id,
            changes: after === undefined ? null : diffRows({ before, after })
        });
        return after ?? before;
    });
}

/** A unit only makes sense next to a number. */
function assertUnit({
    type,
    unit
}: {
    readonly type: AttributeInsert['type'];
    readonly unit: string | null | undefined;
}): void {
    if (typeof unit !== 'string' || type === 'number') return;
    throw invalidField({ path: 'unit', message: 'Only a number has a unit' });
}

/** Only an attribute of type `option` has options. */
export async function createAttribute({
    db,
    actorId,
    input
}: Omit<Change, 'id'> & { readonly input: AttributeInsert }) {
    assertUnit({ type: input.type, unit: input.unit });
    return db.transaction(async (tx) => {
        const row = firstOr404(
            await tx
                .insert(attributeDefinitions)
                .values({
                    position: lastPosition({ column: attributeDefinitions.position }),
                    ...input
                })
                .returning()
        );
        await recordAudit({
            db: tx,
            actorId,
            action: 'create',
            entity: 'attribute',
            entityId: row.id
        });
        return { ...row, options: [] };
    });
}

export const updateAttribute = ({
    input,
    ...change
}: Change & { readonly input: AttributeUpdate }) =>
    changeAttribute({
        ...change,
        run: async (tx) => {
            const { type } = await getAttribute({ db: tx, id: change.id });
            assertUnit({ type, unit: input.unit });
            await tx
                .update(attributeDefinitions)
                .set(input)
                .where(eq(attributeDefinitions.id, change.id));
        }
    });

/** Deletes an attribute for good. The database rejects it while a product uses it. */
export const deleteAttribute = (change: Change) =>
    changeAttribute({
        ...change,
        action: 'purge',
        run: (tx) => tx.delete(attributeDefinitions).where(eq(attributeDefinitions.id, change.id))
    });

export const addOption = ({
    input,
    ...change
}: Change & { readonly input: AttributeOptionInsert }) =>
    changeAttribute({
        ...change,
        run: async (tx) => {
            const { type } = await getAttribute({ db: tx, id: change.id });
            if (type !== 'option') {
                throw new ApiError({ code: 'conflict', message: 'The attribute has no options' });
            }
            await tx.insert(attributeOptions).values({
                position: lastPosition({
                    column: attributeOptions.position,
                    where: eq(attributeOptions.attributeId, change.id)
                }),
                ...input,
                attributeId: change.id
            });
        }
    });

const isOption = ({ id, optionId }: { readonly id: string; readonly optionId: string }) =>
    and(eq(attributeOptions.attributeId, id), eq(attributeOptions.id, optionId));

export const updateOption = ({
    optionId,
    input,
    ...change
}: Change & { readonly optionId: string; readonly input: AttributeOptionUpdate }) =>
    changeAttribute({
        ...change,
        run: async (tx) => {
            const where = isOption({ id: change.id, optionId });
            const rows = await tx.update(attributeOptions).set(input).where(where).returning();
            if (rows.length === 0) throw notFound();
        }
    });

export const deleteOption = ({ optionId, ...change }: Change & { readonly optionId: string }) =>
    changeAttribute({
        ...change,
        run: async (tx) => {
            const where = isOption({ id: change.id, optionId });
            const rows = await tx.delete(attributeOptions).where(where).returning();
            if (rows.length === 0) throw notFound();
        }
    });

/** Saves the order of every attribute, from first to last. */
export async function reorderAttributes({
    db,
    actorId,
    ids
}: Omit<Change, 'id'> & { readonly ids: readonly string[] }): Promise<void> {
    await db.transaction(async (tx) => {
        const found = await tx
            .select({ id: attributeDefinitions.id })
            .from(attributeDefinitions)
            .orderBy(asc(attributeDefinitions.id))
            .for('update');
        assertSameIds({ found, ids });
        for (const [position, id] of ids.entries()) {
            await tx
                .update(attributeDefinitions)
                .set({ position })
                .where(eq(attributeDefinitions.id, id));
        }
        await recordAudit({
            db: tx,
            actorId,
            action: 'reorder',
            entity: 'attribute',
            entityId: null,
            changes: { ids: { from: null, to: ids } }
        });
    });
}

/** Saves the order of every option of an attribute. */
export const reorderOptions = ({ ids, ...change }: Change & { readonly ids: readonly string[] }) =>
    changeAttribute({
        ...change,
        run: async (tx) => {
            const { options } = await getAttribute({ db: tx, id: change.id });
            assertSameIds({ found: options, ids });
            for (const [position, id] of ids.entries()) {
                await tx
                    .update(attributeOptions)
                    .set({ position })
                    .where(eq(attributeOptions.id, id));
            }
        }
    });

/** Somebody can add or delete one while another person sorts the list. */
function assertSameIds({
    found,
    ids
}: {
    readonly found: readonly { readonly id: string }[];
    readonly ids: readonly string[];
}): void {
    if (found.length === ids.length && found.every(({ id }) => ids.includes(id))) return;
    throw new ApiError({ code: 'conflict', message: 'The list is out of date' });
}

/** Filters that a category offers, in order. */
export async function getCategoryAttributes({ db, id }: Omit<Change, 'actorId'>) {
    await categoryService.get({ db, id });
    const rows = await db
        .select({ id: categoryAttributes.attributeId })
        .from(categoryAttributes)
        .where(eq(categoryAttributes.categoryId, id))
        .orderBy(asc(categoryAttributes.position));
    return { attributeIds: rows.map((row) => row.id) };
}

/** Replaces the filters of a category. */
export async function replaceCategoryAttributes({
    db,
    actorId,
    id,
    attributeIds
}: Change & { readonly attributeIds: readonly string[] }) {
    return db.transaction(async (tx) => {
        await categoryService.lock({ db: tx, id, isDeleted: false });
        const before = await getCategoryAttributes({ db: tx, id });
        const found = await tx
            .select({ id: attributeDefinitions.id })
            .from(attributeDefinitions)
            .where(inArray(attributeDefinitions.id, [...attributeIds]))
            .for('share');
        if (found.length !== attributeIds.length) {
            throw invalidField({ path: 'attributeIds', message: 'Must be existing attributes' });
        }
        await tx.delete(categoryAttributes).where(eq(categoryAttributes.categoryId, id));
        if (attributeIds.length > 0) {
            await tx.insert(categoryAttributes).values(
                attributeIds.map((attributeId, position) => ({
                    categoryId: id,
                    attributeId,
                    position
                }))
            );
        }
        const after = { attributeIds: [...attributeIds] };
        await recordAudit({
            db: tx,
            actorId,
            action: 'update',
            entity: 'category',
            entityId: id,
            changes: diffRows({ before, after })
        });
        return after;
    });
}
