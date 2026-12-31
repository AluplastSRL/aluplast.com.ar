import {
    type Database,
    finishes,
    lines,
    productLines,
    productModels,
    products,
    productVariants,
    variantFinishes
} from '@repo/db';
import type {
    ProductLineInsert,
    ProductLineUpdate,
    ProductModelInsert,
    ProductModelUpdate,
    ProductVariantInsert,
    ProductVariantUpdate
} from '@repo/schemas';
import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import { diffRows, recordAudit } from '../../core/audit.ts';
import { ApiError, invalidField, notFound } from '../../core/errors.ts';
import { assertSameIds, firstOr404, lastPosition } from '../../core/query.ts';
import {
    loadParts,
    lockProduct,
    type ProductChange,
    type ProductParts
} from './products.service.ts';

type PartName = Exclude<keyof ProductParts, 'publications'>;

/** Changes one part of a live product and records the difference of that part. */
export async function changePart({
    db,
    actorId,
    id,
    part,
    run
}: ProductChange & {
    readonly part: PartName;
    readonly run: (tx: Database) => Promise<unknown>;
}): Promise<void> {
    await db.transaction(async (tx) => {
        await lockProduct({ db: tx, id });
        const before = await loadParts({ db: tx, id });
        await run(tx);
        const after = await loadParts({ db: tx, id });
        await tx
            .update(products)
            .set({ updatedAt: new Date().toISOString() })
            .where(eq(products.id, id));
        await recordAudit({
            db: tx,
            actorId,
            action: 'update',
            entity: 'product',
            entityId: id,
            changes: diffRows({
                before: { [part]: before[part] },
                after: { [part]: after[part] }
            })
        });
    });
}

/** An update or deletion that found no row belongs to another product or to none. */
function assertFound(rows: readonly unknown[]): void {
    if (rows.length === 0) throw notFound();
}

/** The part does not exist in this product: same answer as if it did not exist at all. */
export async function assertLineOfProduct({
    db,
    id,
    productLineIds
}: {
    readonly db: Database;
    readonly id: string;
    readonly productLineIds: readonly (string | null | undefined)[];
}): Promise<void> {
    const wanted = [...new Set(productLineIds.filter((value) => typeof value === 'string'))];
    if (wanted.length === 0) return;
    const found = await db
        .select({ id: productLines.id })
        .from(productLines)
        .where(and(eq(productLines.productId, id), inArray(productLines.id, wanted)));
    if (found.length !== wanted.length) {
        throw invalidField({ path: 'productLineId', message: 'Must be a line of the product' });
    }
}

type Part = ProductChange & { readonly partId: string };

export const addProductLine = ({
    input,
    ...change
}: ProductChange & { readonly input: ProductLineInsert }) =>
    changePart({
        ...change,
        part: 'lines',
        run: async (tx) => {
            const found = await tx
                .select({ id: lines.id })
                .from(lines)
                .where(and(eq(lines.id, input.lineId), isNull(lines.deletedAt)))
                .for('share');
            if (found.length === 0) {
                throw invalidField({ path: 'lineId', message: 'Must be an existing line' });
            }
            await tx.insert(productLines).values({
                position: lastPosition({
                    column: productLines.position,
                    where: eq(productLines.productId, change.id)
                }),
                ...input,
                productId: change.id
            });
        }
    });

const isLine = ({ id, partId }: Part) =>
    and(eq(productLines.productId, id), eq(productLines.id, partId));

export const updateProductLine = ({
    input,
    ...change
}: Part & { readonly input: ProductLineUpdate }) =>
    changePart({
        ...change,
        part: 'lines',
        run: async (tx) =>
            assertFound(await tx.update(productLines).set(input).where(isLine(change)).returning())
    });

/** Its photos and colors go with it, but a line with variants cannot be removed. */
export const removeProductLine = (change: Part) =>
    changePart({
        ...change,
        part: 'lines',
        run: async (tx) => {
            const used = await tx
                .select({ id: productVariants.id })
                .from(productVariants)
                .where(eq(productVariants.productLineId, change.partId))
                .limit(1);
            if (used.length > 0) {
                throw new ApiError({
                    code: 'conflict',
                    message: 'The line has variants. Remove or move them first'
                });
            }
            assertFound(await tx.delete(productLines).where(isLine(change)).returning());
        }
    });

export const addModel = ({
    input,
    ...change
}: ProductChange & { readonly input: ProductModelInsert }) =>
    changePart({
        ...change,
        part: 'models',
        run: (tx) =>
            tx.insert(productModels).values({
                position: lastPosition({
                    column: productModels.position,
                    where: eq(productModels.productId, change.id)
                }),
                ...input,
                productId: change.id
            })
    });

const isModel = ({ id, partId }: Part) =>
    and(eq(productModels.productId, id), eq(productModels.id, partId));

export const updateModel = ({ input, ...change }: Part & { readonly input: ProductModelUpdate }) =>
    changePart({
        ...change,
        part: 'models',
        run: async (tx) =>
            assertFound(
                await tx.update(productModels).set(input).where(isModel(change)).returning()
            )
    });

export const removeModel = (change: Part) =>
    changePart({
        ...change,
        part: 'models',
        run: async (tx) =>
            assertFound(await tx.delete(productModels).where(isModel(change)).returning())
    });

/** Saves the finishes of a variant: at most one structure and one fabric. */
async function replaceVariantFinishes({
    db,
    variantId,
    finishIds
}: {
    readonly db: Database;
    readonly variantId: string;
    readonly finishIds: readonly string[];
}): Promise<void> {
    const current = db
        .select({ id: variantFinishes.finishId })
        .from(variantFinishes)
        .where(eq(variantFinishes.variantId, variantId));
    const found =
        finishIds.length === 0
            ? []
            : await db
                  .select({ id: finishes.id, kind: finishes.kind })
                  .from(finishes)
                  .where(
                      and(
                          inArray(finishes.id, [...finishIds]),
                          // One in the trash can stay where it was, but not be added.
                          or(isNull(finishes.deletedAt), inArray(finishes.id, current))
                      )
                  )
                  .for('share');
    const kinds = new Set(found.map((finish) => finish.kind));
    if (found.length !== finishIds.length || kinds.size !== found.length) {
        throw invalidField({
            path: 'finishIds',
            message: 'Must be existing finishes, at most one of each kind'
        });
    }
    await db.delete(variantFinishes).where(eq(variantFinishes.variantId, variantId));
    if (found.length > 0) {
        await db
            .insert(variantFinishes)
            .values(found.map(({ id, kind }) => ({ variantId, finishId: id, kind })));
    }
}

export const addVariant = ({
    input: { finishIds, ...values },
    ...change
}: ProductChange & { readonly input: ProductVariantInsert }) =>
    changePart({
        ...change,
        part: 'variants',
        run: async (tx) => {
            const { id } = change;
            await assertLineOfProduct({ db: tx, id, productLineIds: [values.productLineId] });
            const variant = firstOr404(
                await tx
                    .insert(productVariants)
                    .values({
                        position: lastPosition({
                            column: productVariants.position,
                            where: eq(productVariants.productId, id)
                        }),
                        ...values,
                        productId: id
                    })
                    .returning({ id: productVariants.id })
            );
            await replaceVariantFinishes({ db: tx, variantId: variant.id, finishIds });
        }
    });

const isVariant = ({ id, partId }: Part) =>
    and(eq(productVariants.productId, id), eq(productVariants.id, partId));

export const updateVariant = ({
    input: { finishIds, ...values },
    ...change
}: Part & { readonly input: ProductVariantUpdate }) =>
    changePart({
        ...change,
        part: 'variants',
        run: async (tx) => {
            const { id, partId } = change;
            await assertLineOfProduct({ db: tx, id, productLineIds: [values.productLineId] });
            // The date also changes when only the finishes do.
            const set = { ...values, updatedAt: new Date().toISOString() };
            assertFound(
                await tx.update(productVariants).set(set).where(isVariant(change)).returning()
            );
            if (finishIds !== undefined) {
                await replaceVariantFinishes({ db: tx, variantId: partId, finishIds });
            }
        }
    });

export const removeVariant = (change: Part) =>
    changePart({
        ...change,
        part: 'variants',
        run: async (tx) =>
            assertFound(await tx.delete(productVariants).where(isVariant(change)).returning())
    });

const SORTABLE_TABLES = {
    lines: productLines,
    models: productModels,
    variants: productVariants
} as const;

/** Saves the order of every line, model or variant of a product, from first to last. */
export const reorderPart = ({
    part,
    ids,
    ...change
}: ProductChange & {
    readonly part: keyof typeof SORTABLE_TABLES;
    readonly ids: readonly string[];
}) =>
    changePart({
        ...change,
        part,
        run: async (tx) => {
            const table = SORTABLE_TABLES[part];
            const found = await tx
                .select({ id: table.id })
                .from(table)
                .where(eq(table.productId, change.id));
            assertSameIds({ found, ids });
            for (const [position, id] of ids.entries()) {
                await tx.update(table).set({ position }).where(eq(table.id, id));
            }
        }
    });
