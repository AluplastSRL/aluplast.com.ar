import { z } from 'zod';
import {
    freeText,
    hexColorSchema,
    idSchema,
    nameSchema,
    positionSchema,
    singleLine,
    slugSchema,
    trashFields
} from '../common/fields.ts';
import {
    asUpdate,
    idParamsSchema,
    listOf,
    pageOf,
    paginationFields,
    searchQuerySchema,
    trashQueryFields
} from '../common/http.ts';
import { finishKindSchema, publicationStatusSchema, siteSchema, sitesSchema } from '../enums.ts';
import { mediaPublicSchema } from '../media/media.schema.ts';

/** Structure color or upholstery fabric, shared by the whole catalog. */
export const finishSchema = z.object({
    id: idSchema,
    kind: finishKindSchema,
    name: nameSchema,
    slug: slugSchema,
    /** Commercial series as published, for example `Serie T`. */
    series: singleLine({ max: 100 }).nullable(),
    details: z.array(freeText({ max: 1000 })).max(20),
    /** Approximate on-screen color, only when the client provides it. */
    colorHex: hexColorSchema.nullable(),
    swatchMediaId: idSchema.nullable(),
    /** Where it is offered in the panel. The public lists depend on the products that use it. */
    sites: sitesSchema,
    position: positionSchema,
    status: publicationStatusSchema,
    ...trashFields
});
export type Finish = z.infer<typeof finishSchema>;

const editable = finishSchema.omit({
    id: true,
    status: true,
    createdAt: true,
    updatedAt: true,
    deletedAt: true
});

export const finishInsertSchema = editable
    .partial({
        sites: true,
        series: true,
        details: true,
        colorHex: true,
        swatchMediaId: true,
        position: true
    })
    .strict();
export type FinishInsert = z.infer<typeof finishInsertSchema>;

/** The kind never changes, because variants depend on it. */
export const finishUpdateSchema = asUpdate({
    object: editable.omit({ kind: true }).partial().strict()
});
export type FinishUpdate = z.infer<typeof finishUpdateSchema>;

export const finishIdParamsSchema = idParamsSchema;

export const finishListQuerySchema = z.object({
    ...paginationFields,
    ...trashQueryFields,
    q: searchQuerySchema,
    site: siteSchema.optional(),
    kind: finishKindSchema.optional(),
    status: publicationStatusSchema.optional()
});
export type FinishListQuery = z.infer<typeof finishListQuerySchema>;

export const finishAdminResponseSchema = finishSchema.meta({ id: 'FinishAdmin' });
export type FinishAdminResponse = z.infer<typeof finishAdminResponseSchema>;

export const finishListResponseSchema = pageOf({ item: finishAdminResponseSchema }).meta({
    id: 'FinishAdminList'
});
export type FinishListResponse = z.infer<typeof finishListResponseSchema>;

export const finishPublicResponseSchema = z
    .object({
        id: idSchema,
        kind: finishKindSchema,
        name: nameSchema,
        slug: slugSchema,
        series: z.string().nullable(),
        details: z.array(z.string()),
        colorHex: hexColorSchema.nullable(),
        swatch: mediaPublicSchema.nullable()
    })
    .meta({ id: 'Finish' });
export type FinishPublicResponse = z.infer<typeof finishPublicResponseSchema>;

export const finishPublicListResponseSchema = listOf({ item: finishPublicResponseSchema }).meta({
    id: 'FinishList'
});
export type FinishPublicListResponse = z.infer<typeof finishPublicListResponseSchema>;
