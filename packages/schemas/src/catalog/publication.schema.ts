import { z } from 'zod';
import {
    idSchema,
    positionSchema,
    seoFields,
    slugSchema,
    timestampFields,
    timestampSchema,
    webUrlSchema
} from '../common/fields.ts';
import { asUpdate } from '../common/http.ts';
import { publicationStatusSchema, siteSchema } from '../enums.ts';

/** Presence of a product in one site, with its own address, status and metadata. */
export const productPublicationSchema = z.object({
    id: idSchema,
    productId: idSchema,
    site: siteSchema,
    slug: slugSchema,
    status: publicationStatusSchema,
    isFeatured: z.boolean(),
    position: positionSchema,
    ...seoFields,
    /** Address of the product in the previous website, used to build redirects. */
    legacyUrl: webUrlSchema.nullable(),
    publishedAt: timestampSchema.nullable(),
    ...timestampFields
});
export type ProductPublication = z.infer<typeof productPublicationSchema>;

/** Category of a publication. Both always belong to the same site. */
export const publicationCategorySchema = z.object({
    publicationId: idSchema,
    categoryId: idSchema,
    site: siteSchema,
    position: positionSchema
});
export type PublicationCategory = z.infer<typeof publicationCategorySchema>;

const editable = productPublicationSchema
    .omit({
        id: true,
        productId: true,
        status: true,
        publishedAt: true,
        createdAt: true,
        updatedAt: true
    })
    .extend({
        /** The first category is the main one, used for the breadcrumb. */
        categoryIds: z
            .array(idSchema)
            .max(20)
            .refine((ids) => new Set(ids).size === ids.length, { message: 'Ids must be unique' })
    });

/** Adds the product to a site as a draft. */
export const productPublicationInsertSchema = editable
    .partial({
        isFeatured: true,
        position: true,
        seoTitle: true,
        seoDescription: true,
        legacyUrl: true
    })
    .strict();
export type ProductPublicationInsert = z.infer<typeof productPublicationInsertSchema>;

export const productPublicationUpdateSchema = asUpdate({
    object: editable.omit({ site: true }).partial().strict()
});
export type ProductPublicationUpdate = z.infer<typeof productPublicationUpdateSchema>;

/** A product has one publication per site, so the site identifies it. */
export const productPublicationParamsSchema = z.object({ id: idSchema, site: siteSchema });
export type ProductPublicationParams = z.infer<typeof productPublicationParamsSchema>;

export const productPublicationAdminResponseSchema = productPublicationSchema
    .extend({ categoryIds: z.array(idSchema) })
    .meta({ id: 'ProductPublicationAdmin' });
export type ProductPublicationAdminResponse = z.infer<typeof productPublicationAdminResponseSchema>;
