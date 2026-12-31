import { z } from 'zod';
import {
    freeText,
    idSchema,
    markdownSchema,
    nameSchema,
    seoFields,
    slugSchema,
    timestampSchema,
    trashFields,
    webUrlSchema
} from '../common/fields.ts';
import {
    idParamsSchema,
    pageOf,
    paginationFields,
    searchQuerySchema,
    trashQueryFields
} from '../common/http.ts';
import {
    newsKindSchema,
    publicationStatusSchema,
    siteSchema,
    socialNetworkSchema
} from '../enums.ts';
import { mediaAdminResponseSchema, mediaPublicSchema } from '../media/media.schema.ts';

/** Excerpt of an article or full text of a post, which can be long. */
const newsSummarySchema = freeText({ max: 5000 });

/**
 * Own article, with its page, or social network post, which only links to the network.
 * `publishedAt` is the date shown to visitors and can be edited.
 */
export const newsItemSchema = z.object({
    id: idSchema,
    site: siteSchema,
    kind: newsKindSchema,
    title: nameSchema,
    slug: slugSchema.nullable(),
    summary: newsSummarySchema.nullable(),
    body: markdownSchema.nullable(),
    category: nameSchema.nullable(),
    socialNetwork: socialNetworkSchema.nullable(),
    externalUrl: webUrlSchema.nullable(),
    status: publicationStatusSchema,
    publishedAt: timestampSchema.nullable(),
    ...seoFields,
    ...trashFields
});
export type NewsItem = z.infer<typeof newsItemSchema>;

const common = z.object({
    site: siteSchema,
    title: nameSchema,
    summary: newsSummarySchema.nullable().optional(),
    publishedAt: timestampSchema.nullable().optional()
});

/** Own article. It has an address and a body. */
export const newsArticleInsertSchema = common
    .extend({
        kind: z.literal('article'),
        slug: slugSchema,
        body: markdownSchema,
        category: nameSchema.nullable().optional(),
        seoTitle: seoFields.seoTitle.optional(),
        seoDescription: seoFields.seoDescription.optional()
    })
    .strict();

/** Social network post. It has no page: visitors go to the original. */
export const newsSocialPostInsertSchema = common
    .extend({
        kind: z.literal('social_post'),
        socialNetwork: socialNetworkSchema,
        externalUrl: webUrlSchema
    })
    .strict();

export const newsItemInsertSchema = z.discriminatedUnion('kind', [
    newsArticleInsertSchema,
    newsSocialPostInsertSchema
]);
export type NewsItemInsert = z.infer<typeof newsItemInsertSchema>;

/** The kind selects the allowed fields. It must match the stored one and never changes. */
export const newsItemUpdateSchema = z
    .discriminatedUnion('kind', [
        newsArticleInsertSchema
            .omit({ site: true, kind: true })
            .partial()
            .extend({ kind: z.literal('article') }),
        newsSocialPostInsertSchema
            .omit({ site: true, kind: true })
            .partial()
            .extend({ kind: z.literal('social_post') })
    ])
    .refine((value) => Object.keys(value).length > 1, {
        message: 'At least one field is required'
    });
export type NewsItemUpdate = z.infer<typeof newsItemUpdateSchema>;

export const newsItemIdParamsSchema = idParamsSchema;

export const newsItemListQuerySchema = z.object({
    ...paginationFields,
    ...trashQueryFields,
    q: searchQuerySchema,
    site: siteSchema.optional(),
    kind: newsKindSchema.optional(),
    status: publicationStatusSchema.optional()
});
export type NewsItemListQuery = z.infer<typeof newsItemListQuerySchema>;

export const newsItemAdminResponseSchema = newsItemSchema.meta({ id: 'NewsItemAdmin' });
export type NewsItemAdminResponse = z.infer<typeof newsItemAdminResponseSchema>;

export const newsItemAdminDetailSchema = newsItemSchema
    .extend({ media: z.array(mediaAdminResponseSchema) })
    .meta({ id: 'NewsItemAdminDetail' });
export type NewsItemAdminDetail = z.infer<typeof newsItemAdminDetailSchema>;

export const newsItemListResponseSchema = pageOf({ item: newsItemAdminResponseSchema }).meta({
    id: 'NewsItemAdminList'
});
export type NewsItemListResponse = z.infer<typeof newsItemListResponseSchema>;

export const newsItemPublicResponseSchema = z
    .object({
        id: idSchema,
        kind: newsKindSchema,
        title: nameSchema,
        slug: slugSchema.nullable(),
        summary: newsSummarySchema.nullable(),
        body: markdownSchema.nullable(),
        category: nameSchema.nullable(),
        socialNetwork: socialNetworkSchema.nullable(),
        externalUrl: z.string().nullable(),
        publishedAt: timestampSchema.nullable(),
        media: z.array(mediaPublicSchema),
        ...seoFields
    })
    .meta({ id: 'NewsItem' });
export type NewsItemPublicResponse = z.infer<typeof newsItemPublicResponseSchema>;

export const newsItemPublicListQuerySchema = z.object({
    ...paginationFields,
    kind: newsKindSchema.optional(),
    category: nameSchema.optional()
});
export type NewsItemPublicListQuery = z.infer<typeof newsItemPublicListQuerySchema>;

export const newsItemPublicListResponseSchema = pageOf({ item: newsItemPublicResponseSchema }).meta(
    { id: 'NewsItemList' }
);
export type NewsItemPublicListResponse = z.infer<typeof newsItemPublicListResponseSchema>;
