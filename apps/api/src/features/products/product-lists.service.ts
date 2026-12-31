import {
    attributeDefinitions,
    attributeOptions,
    finishes,
    productAttributeValues,
    productFinishes,
    productMedia,
    productRelations,
    products,
    productVariants
} from '@repo/db';
import {
    type MediaKind,
    type ProductAttributesReplace,
    type ProductFinishesReplace,
    type ProductMediaReplace,
    type ProductMediaRole,
    type ProductRelationsReplace,
    variantsLosingFinishes
} from '@repo/schemas';
import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import { invalidField } from '../../core/errors.ts';
import { assertUsableMedia } from '../media/media.service.ts';
import { assertLineOfProduct, changePart } from './product-parts.service.ts';
import { loadParts, type ProductChange } from './products.service.ts';

/*
 * Parts of a product that are saved as a whole list.
 */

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
            // The product is locked, so its variants cannot change meanwhile.
            const { variants, finishes: before } = await loadParts({ db: tx, id });
            if (variantsLosingFinishes({ variants, before, after: input.finishes }).length > 0) {
                throw invalidField({
                    path: 'finishes',
                    message: 'A variant uses a finish that would not be offered'
                });
            }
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
            const current = tx
                .select({ id: productRelations.relatedProductId })
                .from(productRelations)
                .where(eq(productRelations.productId, id));
            const found = await tx
                .select({ id: products.id })
                .from(products)
                .where(
                    and(
                        inArray(products.id, wanted),
                        // One in the trash can stay where it was, but not be added.
                        or(isNull(products.deletedAt), inArray(products.id, current))
                    )
                );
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
