import { z } from 'zod';
import {
    freeText,
    idSchema,
    markdownSchema,
    nameSchema,
    positionSchema,
    singleLine,
    timestampFields
} from '../common/fields.ts';
import { asUpdate } from '../common/http.ts';
import { measureSchema } from '../common/measure.ts';
import { hasCompletePrice, priceFields } from '../common/money.ts';
import {
    finishKindSchema,
    productMediaRoleSchema,
    productRelationKindSchema,
    variantAvailabilitySchema
} from '../enums.ts';

/** Parameters of the routes that target one part of a product. */
export const productPartParamsSchema = z.object({ id: idSchema, partId: idSchema });
export type ProductPartParams = z.infer<typeof productPartParamsSchema>;

/** Line in which a product is offered. It can have its own text and photos. */
export const productLineSchema = z.object({
    id: idSchema,
    productId: idSchema,
    lineId: idSchema,
    description: markdownSchema.nullable(),
    position: positionSchema
});
export type ProductLine = z.infer<typeof productLineSchema>;

export const productLineInsertSchema = productLineSchema
    .omit({ id: true, productId: true })
    .partial({ description: true, position: true })
    .strict();
export type ProductLineInsert = z.infer<typeof productLineInsertSchema>;

export const productLineUpdateSchema = asUpdate({
    object: productLineSchema.pick({ description: true, position: true }).partial().strict()
});
export type ProductLineUpdate = z.infer<typeof productLineUpdateSchema>;

/** Technical model with its measures, such as shower screen 4000-A. */
export const productModelSchema = z.object({
    id: idSchema,
    productId: idSchema,
    code: singleLine({ max: 60 }).nullable(),
    name: nameSchema,
    measures: z.array(measureSchema).max(30),
    notes: freeText({ max: 1000 }).nullable(),
    position: positionSchema
});
export type ProductModel = z.infer<typeof productModelSchema>;

const editableModel = productModelSchema.omit({ id: true, productId: true });

export const productModelInsertSchema = editableModel
    .partial({ code: true, measures: true, notes: true, position: true })
    .strict();
export type ProductModelInsert = z.infer<typeof productModelInsertSchema>;

export const productModelUpdateSchema = asUpdate({ object: editableModel.partial().strict() });
export type ProductModelUpdate = z.infer<typeof productModelUpdateSchema>;

/**
 * Commercial combination that is really offered. Combinations are never generated:
 * one that has no variant can only be consulted.
 */
export const productVariantSchema = z.object({
    id: idSchema,
    productId: idSchema,
    productLineId: idSchema.nullable(),
    name: nameSchema.nullable(),
    sku: singleLine({ max: 60 }).nullable(),
    availability: variantAvailabilitySchema,
    ...priceFields,
    position: positionSchema,
    ...timestampFields
});
export type ProductVariant = z.infer<typeof productVariantSchema>;

/** Finish of a variant. A variant has at most one finish of each kind. */
export const variantFinishSchema = z.object({
    variantId: idSchema,
    finishId: idSchema,
    kind: finishKindSchema
});
export type VariantFinish = z.infer<typeof variantFinishSchema>;

const editableVariant = productVariantSchema
    .omit({ id: true, productId: true, createdAt: true, updatedAt: true })
    .extend({
        finishIds: z
            .array(idSchema)
            .max(2)
            .refine((ids) => new Set(ids).size === ids.length, { message: 'Ids must be unique' })
    });

const priceIssue = {
    path: ['currency'],
    message: 'Amount and currency must be sent together'
};

export const productVariantInsertSchema = editableVariant
    .partial({
        productLineId: true,
        name: true,
        sku: true,
        priceAmount: true,
        currency: true,
        taxIncluded: true,
        position: true
    })
    .strict()
    .refine(hasCompletePrice, priceIssue);
export type ProductVariantInsert = z.infer<typeof productVariantInsertSchema>;

/** To change the price, send both the amount and the currency. */
export const productVariantUpdateSchema = asUpdate({
    object: editableVariant.partial().strict()
}).refine(
    (value) =>
        (value.priceAmount === undefined) === (value.currency === undefined) &&
        hasCompletePrice(value),
    priceIssue
);
export type ProductVariantUpdate = z.infer<typeof productVariantUpdateSchema>;

/** Finish offered by a product, in every line or only in one of them. */
export const productFinishSchema = z.object({
    id: idSchema,
    productId: idSchema,
    finishId: idSchema,
    productLineId: idSchema.nullable()
});
export type ProductFinish = z.infer<typeof productFinishSchema>;

/** Replaces the finishes offered by a product. */
export const productFinishesReplaceSchema = z.strictObject({
    finishes: z
        .array(z.strictObject({ finishId: idSchema, productLineId: idSchema.nullable() }))
        .max(200)
        .refine(
            (list) =>
                new Set(list.map((item) => `${item.finishId}/${item.productLineId}`)).size ===
                list.length,
            { message: 'Finishes must be unique' }
        )
});
export type ProductFinishesReplace = z.infer<typeof productFinishesReplaceSchema>;

/** File of a product. It can belong to one line or to one variant, never to both. */
export const productMediaSchema = z.object({
    id: idSchema,
    productId: idSchema,
    mediaId: idSchema,
    role: productMediaRoleSchema,
    productLineId: idSchema.nullable(),
    variantId: idSchema.nullable(),
    position: positionSchema
});
export type ProductMedia = z.infer<typeof productMediaSchema>;

/** Replaces all files of a product. The order of the list is the order on the page. */
export const productMediaReplaceSchema = z.strictObject({
    media: z
        .array(
            z
                .strictObject({
                    mediaId: idSchema,
                    role: productMediaRoleSchema,
                    productLineId: idSchema.nullable().optional(),
                    variantId: idSchema.nullable().optional()
                })
                .refine((item) => !(item.productLineId && item.variantId), {
                    path: ['variantId'],
                    message: 'Choose a line or a variant, not both'
                })
        )
        .max(300)
        .refine(
            (list) =>
                new Set(
                    list.map((item) =>
                        [item.mediaId, item.role, item.productLineId, item.variantId].join('/')
                    )
                ).size === list.length,
            { message: 'Media must be unique' }
        )
});
export type ProductMediaReplace = z.infer<typeof productMediaReplaceSchema>;

export const productRelationSchema = z.object({
    productId: idSchema,
    relatedProductId: idSchema,
    kind: productRelationKindSchema,
    position: positionSchema
});
export type ProductRelation = z.infer<typeof productRelationSchema>;

/** Replaces the related products. */
export const productRelationsReplaceSchema = z.strictObject({
    relations: z
        .array(z.strictObject({ relatedProductId: idSchema, kind: productRelationKindSchema }))
        .max(60)
        .refine(
            (list) =>
                new Set(list.map((item) => `${item.relatedProductId}/${item.kind}`)).size ===
                list.length,
            { message: 'Relations must be unique' }
        )
});
export type ProductRelationsReplace = z.infer<typeof productRelationsReplaceSchema>;
