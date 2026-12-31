import { z } from 'zod';
import {
    idSchema,
    nameSchema,
    positionSchema,
    singleLine,
    slugSchema,
    timestampFields
} from '../common/fields.ts';
import { asUpdate, idParamsSchema } from '../common/http.ts';
import { attributeTypeSchema } from '../enums.ts';

/** Filterable characteristic, such as the opening type. `key` is its URL parameter. */
export const attributeDefinitionSchema = z.object({
    id: idSchema,
    key: slugSchema,
    name: nameSchema,
    type: attributeTypeSchema,
    unit: singleLine({ max: 20 }).nullable(),
    isFilterable: z.boolean(),
    position: positionSchema,
    ...timestampFields
});
export type AttributeDefinition = z.infer<typeof attributeDefinitionSchema>;

/** Allowed value of an attribute of type `option`. */
export const attributeOptionSchema = z.object({
    id: idSchema,
    attributeId: idSchema,
    name: nameSchema,
    slug: slugSchema,
    position: positionSchema
});
export type AttributeOption = z.infer<typeof attributeOptionSchema>;

const editable = attributeDefinitionSchema.omit({ id: true, createdAt: true, updatedAt: true });

export const attributeInsertSchema = editable
    .partial({ unit: true, isFilterable: true, position: true })
    .strict();
export type AttributeInsert = z.infer<typeof attributeInsertSchema>;

/** The type never changes, because stored values depend on it. */
export const attributeUpdateSchema = asUpdate({
    object: editable.omit({ type: true }).partial().strict()
});
export type AttributeUpdate = z.infer<typeof attributeUpdateSchema>;

const editableOption = attributeOptionSchema.omit({ id: true, attributeId: true });

export const attributeOptionInsertSchema = editableOption.partial({ position: true }).strict();
export type AttributeOptionInsert = z.infer<typeof attributeOptionInsertSchema>;

export const attributeOptionUpdateSchema = asUpdate({
    object: editableOption.partial().strict()
});
export type AttributeOptionUpdate = z.infer<typeof attributeOptionUpdateSchema>;

export const attributeIdParamsSchema = idParamsSchema;
export const attributeOptionParamsSchema = z.object({ id: idSchema, optionId: idSchema });
export type AttributeOptionParams = z.infer<typeof attributeOptionParamsSchema>;

/** Attributes offered by a category. The order of the list is the order of the filters. */
export const categoryAttributesReplaceSchema = z.strictObject({
    attributeIds: z
        .array(idSchema)
        .max(30)
        .refine((ids) => new Set(ids).size === ids.length, { message: 'Ids must be unique' })
});
export type CategoryAttributesReplace = z.infer<typeof categoryAttributesReplaceSchema>;

export const attributeAdminResponseSchema = attributeDefinitionSchema
    .extend({ options: z.array(attributeOptionSchema) })
    .meta({ id: 'AttributeAdmin' });
export type AttributeAdminResponse = z.infer<typeof attributeAdminResponseSchema>;

export const attributeListResponseSchema = z
    .object({ items: z.array(attributeAdminResponseSchema) })
    .meta({ id: 'AttributeAdminList' });
export type AttributeListResponse = z.infer<typeof attributeListResponseSchema>;

/** Stored value: exactly one of the three columns is set, according to the type. */
export const productAttributeValueSchema = z.object({
    id: idSchema,
    productId: idSchema,
    attributeId: idSchema,
    optionId: idSchema.nullable(),
    booleanValue: z.boolean().nullable(),
    numberValue: z.number().nullable()
});
export type ProductAttributeValue = z.infer<typeof productAttributeValueSchema>;

/** Replaces all attribute values of a product. An `option` attribute admits several. */
export const productAttributesReplaceSchema = z.strictObject({
    values: z
        .array(
            z.discriminatedUnion('type', [
                z.strictObject({
                    type: z.literal('option'),
                    attributeId: idSchema,
                    optionIds: z
                        .array(idSchema)
                        .min(1)
                        .max(30)
                        .refine((ids) => new Set(ids).size === ids.length, {
                            message: 'Ids must be unique'
                        })
                }),
                z.strictObject({
                    type: z.literal('boolean'),
                    attributeId: idSchema,
                    value: z.boolean()
                }),
                z.strictObject({
                    type: z.literal('number'),
                    attributeId: idSchema,
                    value: z.number()
                })
            ])
        )
        .max(60)
        .refine((values) => new Set(values.map((v) => v.attributeId)).size === values.length, {
            message: 'Each attribute can appear once'
        })
});
export type ProductAttributesReplace = z.infer<typeof productAttributesReplaceSchema>;

/** Prefix of the attribute filters in the address: `attr.<key>=<value>`, repeatable. */
export const ATTRIBUTE_FILTER_PREFIX = 'attr.';

/** Attribute filters by key. Values are option slugs, numbers, `true` or `false`. */
export const attributeFiltersSchema = z.record(slugSchema, z.array(slugSchema).min(1).max(20));
export type AttributeFilters = z.infer<typeof attributeFiltersSchema>;

/** Collects and validates the attribute filters among all the query parameters. */
export function parseAttributeFilters({
    query
}: {
    readonly query: Readonly<Record<string, readonly string[]>>;
}) {
    return attributeFiltersSchema.safeParse(
        Object.fromEntries(
            Object.entries(query)
                .filter(([name]) => name.startsWith(ATTRIBUTE_FILTER_PREFIX))
                .map(([name, values]) => [name.slice(ATTRIBUTE_FILTER_PREFIX.length), values])
        )
    );
}

/** Attribute shown on a public product page. */
export const productAttributePublicSchema = z
    .object({
        key: slugSchema,
        name: nameSchema,
        unit: z.string().nullable(),
        values: z.array(z.union([z.string(), z.number(), z.boolean()]))
    })
    .meta({ id: 'ProductAttribute' });
export type ProductAttributePublic = z.infer<typeof productAttributePublicSchema>;
