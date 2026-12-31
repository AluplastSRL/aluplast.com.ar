import { z } from 'zod';
import {
    idSchema,
    markdownSchema,
    nameSchema,
    positionSchema,
    seoFields,
    slugSchema,
    timestampSchema,
    trashFields,
    webUrlSchema
} from '../common/fields.ts';
import {
    asUpdate,
    booleanQuerySchema,
    idParamsSchema,
    pageOf,
    paginationFields,
    searchQuerySchema,
    trashQueryFields
} from '../common/http.ts';
import { publicationStatusSchema, siteSchema } from '../enums.ts';
import { mediaAdminResponseSchema, mediaPublicSchema } from '../media/media.schema.ts';

/** Finished work. Projects have no categories. */
export const projectSchema = z.object({
    id: idSchema,
    site: siteSchema,
    title: nameSchema,
    slug: slugSchema,
    description: markdownSchema.nullable(),
    location: nameSchema.nullable(),
    year: z.int().min(1970).max(2100).nullable(),
    isFeatured: z.boolean(),
    /** Address of the project in the previous website, used to build redirects. */
    legacyUrl: webUrlSchema.nullable(),
    publishedAt: timestampSchema.nullable(),
    ...seoFields,
    position: positionSchema,
    status: publicationStatusSchema,
    ...trashFields
});
export type Project = z.infer<typeof projectSchema>;

const editable = projectSchema.omit({
    id: true,
    status: true,
    publishedAt: true,
    createdAt: true,
    updatedAt: true,
    deletedAt: true
});

export const projectInsertSchema = editable
    .partial({
        description: true,
        location: true,
        year: true,
        isFeatured: true,
        legacyUrl: true,
        seoTitle: true,
        seoDescription: true,
        position: true
    })
    .strict();
export type ProjectInsert = z.infer<typeof projectInsertSchema>;

export const projectUpdateSchema = asUpdate({
    object: editable.omit({ site: true }).partial().strict()
});
export type ProjectUpdate = z.infer<typeof projectUpdateSchema>;

export const projectIdParamsSchema = idParamsSchema;

export const projectListQuerySchema = z.object({
    ...paginationFields,
    ...trashQueryFields,
    q: searchQuerySchema,
    site: siteSchema.optional(),
    featured: booleanQuerySchema.optional(),
    status: publicationStatusSchema.optional()
});
export type ProjectListQuery = z.infer<typeof projectListQuerySchema>;

export const projectAdminResponseSchema = projectSchema.meta({ id: 'ProjectAdmin' });
export type ProjectAdminResponse = z.infer<typeof projectAdminResponseSchema>;

/** Project with its ordered gallery, as edited in the panel. */
export const projectAdminDetailSchema = projectSchema
    .extend({ media: z.array(mediaAdminResponseSchema) })
    .meta({ id: 'ProjectAdminDetail' });
export type ProjectAdminDetail = z.infer<typeof projectAdminDetailSchema>;

export const projectListResponseSchema = pageOf({ item: projectAdminResponseSchema }).meta({
    id: 'ProjectAdminList'
});
export type ProjectListResponse = z.infer<typeof projectListResponseSchema>;

export const projectPublicResponseSchema = z
    .object({
        id: idSchema,
        title: nameSchema,
        slug: slugSchema,
        description: markdownSchema.nullable(),
        location: nameSchema.nullable(),
        year: z.int().nullable(),
        isFeatured: z.boolean(),
        media: z.array(mediaPublicSchema),
        ...seoFields
    })
    .meta({ id: 'Project' });
export type ProjectPublicResponse = z.infer<typeof projectPublicResponseSchema>;

/** Public list: the first projects and then «ver más», page by page. */
export const projectPublicListQuerySchema = z.object({
    ...paginationFields,
    featured: booleanQuerySchema.optional()
});
export type ProjectPublicListQuery = z.infer<typeof projectPublicListQuerySchema>;

export const projectPublicListResponseSchema = pageOf({ item: projectPublicResponseSchema }).meta({
    id: 'ProjectList'
});
export type ProjectPublicListResponse = z.infer<typeof projectPublicListResponseSchema>;
