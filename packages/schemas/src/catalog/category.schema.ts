import { z } from 'zod';
import {
    idSchema,
    markdownSchema,
    nameSchema,
    positionSchema,
    seoFields,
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
import { publicationStatusSchema, siteSchema } from '../enums.ts';
import { mediaPublicSchema } from '../media/media.schema.ts';

/** Category of one site. The tree has at most two levels. */
export const categorySchema = z.object({
    id: idSchema,
    site: siteSchema,
    parentId: idSchema.nullable(),
    name: nameSchema,
    slug: slugSchema,
    description: markdownSchema.nullable(),
    coverMediaId: idSchema.nullable(),
    /** Shown among the featured categories of the home page. */
    isFeatured: z.boolean(),
    position: positionSchema,
    status: publicationStatusSchema,
    ...seoFields,
    ...trashFields
});
export type Category = z.infer<typeof categorySchema>;

const editable = categorySchema.omit({
    id: true,
    status: true,
    createdAt: true,
    updatedAt: true,
    deletedAt: true
});

/** New categories start as drafts. */
export const categoryInsertSchema = editable
    .partial({
        parentId: true,
        description: true,
        coverMediaId: true,
        isFeatured: true,
        position: true,
        seoTitle: true,
        seoDescription: true
    })
    .strict();
export type CategoryInsert = z.infer<typeof categoryInsertSchema>;

/** The site of a category never changes, because its products depend on it. */
export const categoryUpdateSchema = asUpdate({
    object: editable.omit({ site: true }).partial().strict()
});
export type CategoryUpdate = z.infer<typeof categoryUpdateSchema>;

export const categoryIdParamsSchema = idParamsSchema;

export const categoryListQuerySchema = z.object({
    ...paginationFields,
    ...trashQueryFields,
    q: searchQuerySchema,
    site: siteSchema.optional(),
    parentId: idSchema.optional(),
    status: publicationStatusSchema.optional()
});
export type CategoryListQuery = z.infer<typeof categoryListQuerySchema>;

export const categoryAdminResponseSchema = categorySchema.meta({ id: 'CategoryAdmin' });
export type CategoryAdminResponse = z.infer<typeof categoryAdminResponseSchema>;

export const categoryListResponseSchema = pageOf({ item: categoryAdminResponseSchema }).meta({
    id: 'CategoryAdminList'
});
export type CategoryListResponse = z.infer<typeof categoryListResponseSchema>;

/** Short reference used inside other public responses. */
export const categoryRefSchema = z
    .object({ id: idSchema, name: nameSchema, slug: slugSchema, parentId: idSchema.nullable() })
    .meta({ id: 'CategoryRef' });
export type CategoryRef = z.infer<typeof categoryRefSchema>;

export const categoryPublicResponseSchema = z
    .object({
        id: idSchema,
        parentId: idSchema.nullable(),
        name: nameSchema,
        slug: slugSchema,
        description: markdownSchema.nullable(),
        cover: mediaPublicSchema.nullable(),
        isFeatured: z.boolean(),
        productCount: z.int().min(0),
        ...seoFields
    })
    .meta({ id: 'Category' });
export type CategoryPublicResponse = z.infer<typeof categoryPublicResponseSchema>;

export const categoryPublicListResponseSchema = listOf({ item: categoryPublicResponseSchema }).meta(
    { id: 'CategoryList' }
);
export type CategoryPublicListResponse = z.infer<typeof categoryPublicListResponseSchema>;
