import { z } from 'zod';
import {
    emailSchema,
    freeText,
    idSchema,
    markdownSchema,
    nameSchema,
    phoneSchema,
    positionSchema,
    seoFields,
    singleLine,
    slugSchema,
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
import { branchKindSchema, publicationStatusSchema } from '../enums.ts';
import { mediaPublicSchema } from '../media/media.schema.ts';

/** Factory or showroom, shared by both sites. */
export const branchSchema = z.object({
    id: idSchema,
    kind: branchKindSchema,
    name: nameSchema,
    slug: slugSchema,
    description: markdownSchema.nullable(),
    address: singleLine({ max: 300 }).nullable(),
    locality: nameSchema,
    province: nameSchema,
    phone: phoneSchema.nullable(),
    whatsapp: phoneSchema.nullable(),
    email: emailSchema.nullable(),
    openingHours: freeText({ max: 500 }).nullable(),
    latitude: z.number().min(-90).max(90).nullable(),
    longitude: z.number().min(-180).max(180).nullable(),
    mapsUrl: webUrlSchema.nullable(),
    coverMediaId: idSchema.nullable(),
    ...seoFields,
    position: positionSchema,
    status: publicationStatusSchema,
    ...trashFields
});
export type Branch = z.infer<typeof branchSchema>;

const editable = branchSchema.omit({
    id: true,
    status: true,
    createdAt: true,
    updatedAt: true,
    deletedAt: true
});

export const branchInsertSchema = editable
    .partial({
        description: true,
        address: true,
        phone: true,
        whatsapp: true,
        email: true,
        openingHours: true,
        latitude: true,
        longitude: true,
        mapsUrl: true,
        coverMediaId: true,
        seoTitle: true,
        seoDescription: true,
        position: true
    })
    .strict();
export type BranchInsert = z.infer<typeof branchInsertSchema>;

export const branchUpdateSchema = asUpdate({ object: editable.partial().strict() });
export type BranchUpdate = z.infer<typeof branchUpdateSchema>;

export const branchIdParamsSchema = idParamsSchema;

export const branchListQuerySchema = z.object({
    ...paginationFields,
    ...trashQueryFields,
    q: searchQuerySchema,
    status: publicationStatusSchema.optional()
});
export type BranchListQuery = z.infer<typeof branchListQuerySchema>;

export const branchAdminResponseSchema = branchSchema.meta({ id: 'BranchAdmin' });
export type BranchAdminResponse = z.infer<typeof branchAdminResponseSchema>;

export const branchListResponseSchema = pageOf({ item: branchAdminResponseSchema }).meta({
    id: 'BranchAdminList'
});
export type BranchListResponse = z.infer<typeof branchListResponseSchema>;

export const branchPublicResponseSchema = z
    .object({
        id: idSchema,
        kind: branchKindSchema,
        name: nameSchema,
        slug: slugSchema,
        description: markdownSchema.nullable(),
        address: z.string().nullable(),
        locality: nameSchema,
        province: nameSchema,
        phone: z.string().nullable(),
        whatsapp: z.string().nullable(),
        email: z.string().nullable(),
        openingHours: z.string().nullable(),
        latitude: z.number().nullable(),
        longitude: z.number().nullable(),
        mapsUrl: z.string().nullable(),
        cover: mediaPublicSchema.nullable(),
        ...seoFields
    })
    .meta({ id: 'Branch' });
export type BranchPublicResponse = z.infer<typeof branchPublicResponseSchema>;

export const branchPublicListResponseSchema = listOf({ item: branchPublicResponseSchema }).meta({
    id: 'BranchList'
});
export type BranchPublicListResponse = z.infer<typeof branchPublicListResponseSchema>;
