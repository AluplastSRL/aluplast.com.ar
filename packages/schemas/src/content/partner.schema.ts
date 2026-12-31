import { z } from 'zod';
import {
    idSchema,
    nameSchema,
    positionSchema,
    trashFields,
    webUrlSchema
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
import { publicationStatusSchema } from '../enums.ts';
import { mediaPublicSchema } from '../media/media.schema.ts';

/** Company shown in the clients strip. The previous site published logos without names. */
export const partnerSchema = z.object({
    id: idSchema,
    name: nameSchema.nullable(),
    logoMediaId: idSchema,
    websiteUrl: webUrlSchema.nullable(),
    position: positionSchema,
    status: publicationStatusSchema,
    ...trashFields
});
export type Partner = z.infer<typeof partnerSchema>;

const editable = partnerSchema.omit({
    id: true,
    status: true,
    createdAt: true,
    updatedAt: true,
    deletedAt: true
});

export const partnerInsertSchema = editable
    .partial({ name: true, websiteUrl: true, position: true })
    .strict();
export type PartnerInsert = z.infer<typeof partnerInsertSchema>;

export const partnerUpdateSchema = asUpdate({ object: editable.partial().strict() });
export type PartnerUpdate = z.infer<typeof partnerUpdateSchema>;

export const partnerIdParamsSchema = idParamsSchema;

export const partnerListQuerySchema = z.object({
    ...paginationFields,
    ...trashQueryFields,
    q: searchQuerySchema,
    status: publicationStatusSchema.optional()
});
export type PartnerListQuery = z.infer<typeof partnerListQuerySchema>;

export const partnerAdminResponseSchema = partnerSchema.meta({ id: 'PartnerAdmin' });
export type PartnerAdminResponse = z.infer<typeof partnerAdminResponseSchema>;

export const partnerListResponseSchema = pageOf({ item: partnerAdminResponseSchema }).meta({
    id: 'PartnerAdminList'
});
export type PartnerListResponse = z.infer<typeof partnerListResponseSchema>;

export const partnerPublicResponseSchema = z
    .object({
        id: idSchema,
        name: nameSchema.nullable(),
        logo: mediaPublicSchema,
        websiteUrl: z.string().nullable()
    })
    .meta({ id: 'Partner' });
export type PartnerPublicResponse = z.infer<typeof partnerPublicResponseSchema>;

export const partnerPublicListResponseSchema = listOf({ item: partnerPublicResponseSchema }).meta({
    id: 'PartnerList'
});
export type PartnerPublicListResponse = z.infer<typeof partnerPublicListResponseSchema>;
