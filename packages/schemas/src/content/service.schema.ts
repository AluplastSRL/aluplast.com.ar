import { z } from 'zod';
import {
    idSchema,
    markdownSchema,
    nameSchema,
    positionSchema,
    seoFields,
    slugSchema,
    summarySchema,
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
import { publicationStatusSchema, siteSchema } from '../enums.ts';
import { mediaPublicSchema } from '../media/media.schema.ts';

/** Service offered by the company, with its own section. */
export const serviceSchema = z.object({
    id: idSchema,
    site: siteSchema,
    name: nameSchema,
    slug: slugSchema,
    summary: summarySchema.nullable(),
    description: markdownSchema.nullable(),
    coverMediaId: idSchema.nullable(),
    ...seoFields,
    position: positionSchema,
    status: publicationStatusSchema,
    ...trashFields
});
export type Service = z.infer<typeof serviceSchema>;

const editable = serviceSchema.omit({
    id: true,
    status: true,
    createdAt: true,
    updatedAt: true,
    deletedAt: true
});

export const serviceInsertSchema = editable
    .partial({
        summary: true,
        description: true,
        coverMediaId: true,
        seoTitle: true,
        seoDescription: true,
        position: true
    })
    .strict();
export type ServiceInsert = z.infer<typeof serviceInsertSchema>;

export const serviceUpdateSchema = asUpdate({
    object: editable.omit({ site: true }).partial().strict()
});
export type ServiceUpdate = z.infer<typeof serviceUpdateSchema>;

export const serviceIdParamsSchema = idParamsSchema;

export const serviceListQuerySchema = z.object({
    ...paginationFields,
    ...trashQueryFields,
    q: searchQuerySchema,
    site: siteSchema.optional(),
    status: publicationStatusSchema.optional()
});
export type ServiceListQuery = z.infer<typeof serviceListQuerySchema>;

export const serviceAdminResponseSchema = serviceSchema.meta({ id: 'ServiceAdmin' });
export type ServiceAdminResponse = z.infer<typeof serviceAdminResponseSchema>;

export const serviceListResponseSchema = pageOf({ item: serviceAdminResponseSchema }).meta({
    id: 'ServiceAdminList'
});
export type ServiceListResponse = z.infer<typeof serviceListResponseSchema>;

export const servicePublicResponseSchema = z
    .object({
        id: idSchema,
        name: nameSchema,
        slug: slugSchema,
        summary: summarySchema.nullable(),
        description: markdownSchema.nullable(),
        cover: mediaPublicSchema.nullable(),
        ...seoFields
    })
    .meta({ id: 'Service' });
export type ServicePublicResponse = z.infer<typeof servicePublicResponseSchema>;

export const servicePublicListResponseSchema = listOf({ item: servicePublicResponseSchema }).meta({
    id: 'ServiceList'
});
export type ServicePublicListResponse = z.infer<typeof servicePublicListResponseSchema>;
