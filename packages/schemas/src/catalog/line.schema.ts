import { z } from 'zod';
import {
    idSchema,
    markdownSchema,
    nameSchema,
    positionSchema,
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
import { lineTierSchema, publicationStatusSchema, siteSchema, sitesSchema } from '../enums.ts';
import { mediaPublicSchema } from '../media/media.schema.ts';

/** Product line shared by both sites, such as Mediterránea or NET. */
export const lineSchema = z.object({
    id: idSchema,
    name: nameSchema,
    slug: slugSchema,
    tier: lineTierSchema.nullable(),
    description: markdownSchema.nullable(),
    coverMediaId: idSchema.nullable(),
    /** Where it is offered in the panel. The public lists depend on the products that use it. */
    sites: sitesSchema,
    position: positionSchema,
    status: publicationStatusSchema,
    ...trashFields
});
export type Line = z.infer<typeof lineSchema>;

const editable = lineSchema.omit({
    id: true,
    status: true,
    createdAt: true,
    updatedAt: true,
    deletedAt: true
});

export const lineInsertSchema = editable
    .partial({ sites: true, tier: true, description: true, coverMediaId: true, position: true })
    .strict();
export type LineInsert = z.infer<typeof lineInsertSchema>;

export const lineUpdateSchema = asUpdate({ object: editable.partial().strict() });
export type LineUpdate = z.infer<typeof lineUpdateSchema>;

export const lineIdParamsSchema = idParamsSchema;

export const lineListQuerySchema = z.object({
    ...paginationFields,
    ...trashQueryFields,
    q: searchQuerySchema,
    site: siteSchema.optional(),
    status: publicationStatusSchema.optional()
});
export type LineListQuery = z.infer<typeof lineListQuerySchema>;

export const lineAdminResponseSchema = lineSchema.meta({ id: 'LineAdmin' });
export type LineAdminResponse = z.infer<typeof lineAdminResponseSchema>;

export const lineListResponseSchema = pageOf({ item: lineAdminResponseSchema }).meta({
    id: 'LineAdminList'
});
export type LineListResponse = z.infer<typeof lineListResponseSchema>;

export const linePublicResponseSchema = z
    .object({
        id: idSchema,
        name: nameSchema,
        slug: slugSchema,
        tier: lineTierSchema.nullable(),
        description: markdownSchema.nullable(),
        cover: mediaPublicSchema.nullable()
    })
    .meta({ id: 'Line' });
export type LinePublicResponse = z.infer<typeof linePublicResponseSchema>;

export const linePublicListResponseSchema = listOf({ item: linePublicResponseSchema }).meta({
    id: 'LineList'
});
export type LinePublicListResponse = z.infer<typeof linePublicListResponseSchema>;
