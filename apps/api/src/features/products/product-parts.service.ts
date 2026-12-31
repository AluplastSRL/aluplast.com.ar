import {
    attributeDefinitions,
    attributeOptions,
    type Database,
    finishes,
    lines,
    productAttributeValues,
    productFinishes,
    productLines,
    productMedia,
    productModels,
    productRelations,
    products,
    productVariants,
    variantFinishes
} from '@repo/db';
import type {
    MediaKind,
    ProductAttributesReplace,
    ProductFinishesReplace,
    ProductLineInsert,
    ProductLineUpdate,
    ProductMediaReplace,
    ProductMediaRole,
    ProductModelInsert,
    ProductModelUpdate,
    ProductRelationsReplace,
    ProductVariantInsert,
    ProductVariantUpdate
} from '@repo/schemas';
import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import { diffRows, recordAudit } from '../../core/audit.ts';
import { ApiError, invalidField, notFound } from '../../core/errors.ts';
import { firstOr404 } from '../../core/query.ts';
import { assertUsableMedia } from '../media/media.service.ts';
import {
    loadParts,
    lockProduct,
    type ProductChange,
    type ProductParts
} from './products.service.ts';

type PartName = Exclude<keyof ProductParts, 'publications'>;

/** Changes one part of a live product and records the difference of that part. */
async function changePart({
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
async function assertLineOfProduct({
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
            await tx.insert(productLines).values({ ...input, productId: change.id });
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
        run: (tx) => tx.insert(productModels).values({ ...input, productId: change.id })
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
                    .values({ ...values, productId: id })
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

export const replaceFinishes = ({
    input,
    ...change
}: ProductChange & { readonly input: ProductFinishesReplace }) =>
    changePart({
        ...change,
        part: 'finishes',
        run: async (tx) => {
            const { id } = change;
            const wanted = [...new Set(input.finishes.map((item) => item.finishId))];
            const current = tx
                .select({ id: productFinishes.finishId })
                .from(productFinishes)
                .where(eq(productFinishes.productId, id));
            const found = await tx
                .select({ id: finishes.id })
                .from(finishes)
                .where(
                    and(
                        inArray(finishes.id, wanted),
                        // One in the trash can stay where it was, but not be added.
                        or(isNull(finishes.deletedAt), inArray(finishes.id, current))
                    )
                )
                .for('share');
            if (found.length !== wanted.length) {
                throw invalidField({ path: 'finishes', message: 'Must be existing finishes' });
            }
            const productLineIds = input.finishes.map((item) => item.productLineId);
            await assertLineOfProduct({ db: tx, id, productLineIds });
            await tx.delete(productFinishes).where(eq(productFinishes.productId, id));
            if (input.finishes.length > 0) {
                await tx
                    .insert(productFinishes)
                    .values(input.finishes.map((item) => ({ ...item, productId: id })));
            }
        }
    });

export const replaceAttributes = ({
    input: { values },
    ...change
}: ProductChange & { readonly input: ProductAttributesReplace }) =>
    changePart({
        ...change,
        part: 'attributes',
        run: async (tx) => {
            const { id: productId } = change;
            const definitions = await tx
                .select({ id: attributeDefinitions.id, type: attributeDefinitions.type })
                .from(attributeDefinitions)
                .where(
                    inArray(
                        attributeDefinitions.id,
                        values.map((value) => value.attributeId)
                    )
                );
            const optionIds = values.flatMap((value) =>
                value.type === 'option' ? value.optionIds : []
            );
            const options = await tx
                .select({ id: attributeOptions.id, attributeId: attributeOptions.attributeId })
                .from(attributeOptions)
                .where(inArray(attributeOptions.id, optionIds));
            const isValid = values.every(
                (value) =>
                    definitions.some(
                        ({ id, type }) => id === value.attributeId && type === value.type
                    ) &&
                    (value.type !== 'option' ||
                        value.optionIds.every((optionId) =>
                            options.some(
                                (option) =>
                                    option.id === optionId &&
                                    option.attributeId === value.attributeId
                            )
                        ))
            );
            if (!isValid) {
                throw invalidField({
                    path: 'values',
                    message: 'Each value must match the type and options of its attribute'
                });
            }
            await tx
                .delete(productAttributeValues)
                .where(eq(productAttributeValues.productId, productId));
            const rows = values.flatMap((value): (typeof productAttributeValues.$inferInsert)[] => {
                const { attributeId } = value;
                if (value.type === 'option') {
                    return value.optionIds.map((optionId) => ({
                        productId,
                        attributeId,
                        optionId
                    }));
                }
                return value.type === 'boolean'
                    ? [{ productId, attributeId, booleanValue: value.value }]
                    : [{ productId, attributeId, numberValue: value.value }];
            });
            if (rows.length > 0) await tx.insert(productAttributeValues).values(rows);
        }
    });

const KINDS_BY_ROLE: Readonly<Record<ProductMediaRole, readonly MediaKind[]>> = {
    gallery: ['image', 'video'],
    render: ['image'],
    operation_video: ['video'],
    instructions: ['document', 'video'],
    datasheet: ['document']
};

export const replaceMedia = ({
    input: { media },
    ...change
}: ProductChange & { readonly input: ProductMediaReplace }) =>
    changePart({
        ...change,
        part: 'media',
        run: async (tx) => {
            const { id } = change;
            for (const [role, kinds] of Object.entries(KINDS_BY_ROLE)) {
                const ids = media.filter((item) => item.role === role).map((item) => item.mediaId);
                await assertUsableMedia({ db: tx, ids, kinds, path: `media.${role}` });
            }
            const productLineIds = media.map((item) => item.productLineId);
            await assertLineOfProduct({ db: tx, id, productLineIds });
            const variantIds = [
                ...new Set(media.map((item) => item.variantId).filter((v) => typeof v === 'string'))
            ];
            const variants = await tx
                .select({ id: productVariants.id })
                .from(productVariants)
                .where(
                    and(eq(productVariants.productId, id), inArray(productVariants.id, variantIds))
                );
            if (variants.length !== variantIds.length) {
                throw invalidField({
                    path: 'variantId',
                    message: 'Must be a variant of the product'
                });
            }
            await tx.delete(productMedia).where(eq(productMedia.productId, id));
            if (media.length > 0) {
                await tx
                    .insert(productMedia)
                    .values(media.map((item, position) => ({ ...item, productId: id, position })));
            }
        }
    });

export const replaceRelations = ({
    input: { relations },
    ...change
}: ProductChange & { readonly input: ProductRelationsReplace }) =>
    changePart({
        ...change,
        part: 'relations',
        run: async (tx) => {
            const { id } = change;
            const wanted = [...new Set(relations.map((item) => item.relatedProductId))];
            const found = await tx
                .select({ id: products.id })
                .from(products)
                .where(and(inArray(products.id, wanted), isNull(products.deletedAt)));
            if (found.length !== wanted.length || wanted.includes(id)) {
                throw invalidField({
                    path: 'relations',
                    message: 'Must be other existing products'
                });
            }
            await tx.delete(productRelations).where(eq(productRelations.productId, id));
            if (relations.length > 0) {
                await tx
                    .insert(productRelations)
                    .values(
                        relations.map((item, position) => ({ ...item, productId: id, position }))
                    );
            }
        }
    });
