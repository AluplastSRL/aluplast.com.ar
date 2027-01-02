import { z } from 'zod';
import { idSchema, markdownSchema, nameSchema, slugSchema, trashFields } from '../common/fields.ts';
import {
    asUpdate,
    idParamsSchema,
    pageOf,
    paginationFields,
    searchQuerySchema,
    trashQueryFields
} from '../common/http.ts';
import { featureSchema, measureSchema, specificationGroupSchema } from '../common/measure.ts';
import { moneySchema } from '../common/money.ts';
import {
    finishKindSchema,
    productMediaRoleSchema,
    productRelationKindSchema,
    publicationStatusSchema,
    siteSchema,
    variantAvailabilitySchema
} from '../enums.ts';
import { mediaAdminResponseSchema, mediaPublicSchema } from '../media/media.schema.ts';
import { productAttributePublicSchema, productAttributeValueSchema } from './attribute.schema.ts';
import { categoryRefSchema } from './category.schema.ts';
import { finishPublicResponseSchema } from './finish.schema.ts';
import { linePublicResponseSchema } from './line.schema.ts';
import {
    productFinishSchema,
    productLineSchema,
    productMediaSchema,
    productModelSchema,
    productRelationSchema,
    productVariantSchema
} from './product-parts.schema.ts';
import { productPublicationAdminResponseSchema } from './publication.schema.ts';

/** Product stored once and published in one or both sites. */
export const productSchema = z.object({
    id: idSchema,
    name: nameSchema,
    description: markdownSchema.nullable(),
    features: z.array(featureSchema).max(60),
    specifications: z.array(specificationGroupSchema).max(40),
    /** Whether the quote form must ask for measures. */
    requiresMeasures: z.boolean(),
    /** Whether visitors can see prices. Only the armchairs show them. */
    showsPrice: z.boolean(),
    ...trashFields
});
export type Product = z.infer<typeof productSchema>;

const editable = productSchema.omit({
    id: true,
    createdAt: true,
    updatedAt: true,
    deletedAt: true
});

/** New products belong to no site until a publication is added. */
export const productInsertSchema = editable
    .partial({
        description: true,
        features: true,
        specifications: true,
        requiresMeasures: true,
        showsPrice: true
    })
    .strict();
export type ProductInsert = z.infer<typeof productInsertSchema>;

export const productUpdateSchema = asUpdate({ object: editable.partial().strict() });
export type ProductUpdate = z.infer<typeof productUpdateSchema>;

export const productIdParamsSchema = idParamsSchema;

export const PRODUCT_ADMIN_SORTS = ['name', '-name', 'updatedAt', '-updatedAt'] as const;

export const productAdminListQuerySchema = z.object({
    ...paginationFields,
    ...trashQueryFields,
    q: searchQuerySchema,
    site: siteSchema.optional(),
    status: publicationStatusSchema.optional(),
    categoryId: idSchema.optional(),
    lineId: idSchema.optional(),
    sort: z.enum(PRODUCT_ADMIN_SORTS).default('name')
});
export type ProductAdminListQuery = z.infer<typeof productAdminListQuerySchema>;

export const productAdminListItemSchema = productSchema
    .pick({ id: true, name: true, createdAt: true, updatedAt: true, deletedAt: true })
    .extend({
        cover: mediaPublicSchema.nullable(),
        publications: z.array(
            z.object({ site: siteSchema, slug: slugSchema, status: publicationStatusSchema })
        )
    })
    .meta({ id: 'ProductAdminListItem' });
export type ProductAdminListItem = z.infer<typeof productAdminListItemSchema>;

export const productAdminListResponseSchema = pageOf({ item: productAdminListItemSchema }).meta({
    id: 'ProductAdminList'
});
export type ProductAdminListResponse = z.infer<typeof productAdminListResponseSchema>;

/** Variant with its finishes, as edited in the panel. */
export const productVariantAdminResponseSchema = productVariantSchema
    .extend({ finishIds: z.array(idSchema) })
    .meta({ id: 'ProductVariantAdmin' });
export type ProductVariantAdminResponse = z.infer<typeof productVariantAdminResponseSchema>;

/** Everything the product editor needs in a single response. */
export const productAdminResponseSchema = productSchema
    .extend({
        publications: z.array(productPublicationAdminResponseSchema),
        lines: z.array(productLineSchema),
        models: z.array(productModelSchema),
        variants: z.array(productVariantAdminResponseSchema),
        finishes: z.array(productFinishSchema),
        attributes: z.array(productAttributeValueSchema),
        media: z.array(productMediaSchema.extend({ asset: mediaAdminResponseSchema })),
        relations: z.array(productRelationSchema)
    })
    .meta({ id: 'ProductAdmin' });
export type ProductAdminResponse = z.infer<typeof productAdminResponseSchema>;

/** Value of a filter that the address can repeat: a product with any of them is found. */
const slugsFilterSchema = z
    .union([slugSchema, z.array(slugSchema).min(1).max(20)])
    .transform((value) => (typeof value === 'string' ? [value] : value))
    .optional();

/** Public listing parameters. `parseAttributeFilters` reads the `attr.<key>` ones. */
export const PRODUCT_PUBLIC_SORTS = ['position', 'name', '-name', 'newest'] as const;

export const productPublicListQuerySchema = z.object({
    ...paginationFields,
    q: searchQuerySchema,
    category: slugSchema.optional(),
    line: slugsFilterSchema,
    finish: slugSchema.optional(),
    /** Finishes by kind, as the facets offer them. */
    structure: slugsFilterSchema,
    fabric: slugsFilterSchema,
    featured: z.literal('true').optional(),
    sort: z.enum(PRODUCT_PUBLIC_SORTS).default('position')
});
export type ProductPublicListQuery = z.infer<typeof productPublicListQuerySchema>;

export const productCardSchema = z
    .object({
        id: idSchema,
        name: nameSchema,
        slug: slugSchema,
        cover: mediaPublicSchema.nullable(),
        /** Second photo of its gallery, for a list that shows another view of it. */
        alternateCover: mediaPublicSchema.nullable(),
        categories: z.array(categoryRefSchema),
        lines: z.array(z.object({ id: idSchema, name: nameSchema, slug: slugSchema })),
        isFeatured: z.boolean(),
        /** Lowest price of the available variants, only when the product shows prices. */
        priceFrom: moneySchema.nullable()
    })
    .meta({ id: 'ProductCard' });
export type ProductCard = z.infer<typeof productCardSchema>;

/** Available filter with the number of products of each value. */
export const facetSchema = z
    .object({
        key: z.string(),
        name: z.string(),
        /** Products with any of its values. If each value has all of them, it divides nothing. */
        total: z.int().min(0),
        values: z.array(z.object({ value: z.string(), name: z.string(), count: z.int().min(0) }))
    })
    .meta({ id: 'Facet' });
export type Facet = z.infer<typeof facetSchema>;

export const productPublicListResponseSchema = pageOf({ item: productCardSchema })
    .extend({ facets: z.array(facetSchema) })
    .meta({ id: 'ProductList' });
export type ProductPublicListResponse = z.infer<typeof productPublicListResponseSchema>;

export const productVariantPublicSchema = z
    .object({
        id: idSchema,
        name: nameSchema.nullable(),
        lineId: idSchema.nullable(),
        availability: variantAvailabilitySchema,
        finishes: z.array(z.object({ id: idSchema, kind: finishKindSchema })),
        /** `null` when the product hides prices or the price is not loaded. */
        price: moneySchema.nullable(),
        taxIncluded: z.boolean().nullable()
    })
    .meta({ id: 'ProductVariant' });
export type ProductVariantPublic = z.infer<typeof productVariantPublicSchema>;

export const productPublicResponseSchema = z
    .object({
        id: idSchema,
        name: nameSchema,
        slug: slugSchema,
        description: markdownSchema.nullable(),
        features: z.array(featureSchema),
        specifications: z.array(specificationGroupSchema),
        requiresMeasures: z.boolean(),
        showsPrice: z.boolean(),
        categories: z.array(categoryRefSchema),
        lines: z.array(linePublicResponseSchema),
        models: z.array(
            z.object({
                id: idSchema,
                code: z.string().nullable(),
                name: nameSchema,
                measures: z.array(measureSchema),
                notes: z.string().nullable()
            })
        ),
        variants: z.array(productVariantPublicSchema),
        finishes: z.array(
            z.object({
                finish: finishPublicResponseSchema,
                /** Line that offers the finish; `null` means every line. */
                lineId: idSchema.nullable()
            })
        ),
        attributes: z.array(productAttributePublicSchema),
        media: z.array(
            z.object({
                media: mediaPublicSchema,
                role: productMediaRoleSchema,
                lineId: idSchema.nullable(),
                variantId: idSchema.nullable()
            })
        ),
        related: z.array(z.object({ kind: productRelationKindSchema, product: productCardSchema })),
        seoTitle: z.string().nullable(),
        seoDescription: z.string().nullable(),
        updatedAt: z.string()
    })
    .meta({ id: 'Product' });
export type ProductPublicResponse = z.infer<typeof productPublicResponseSchema>;
