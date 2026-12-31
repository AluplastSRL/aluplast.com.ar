import { z } from 'zod';
import {
    idSchema,
    markdownSchema,
    nameSchema,
    positionSchema,
    singleLine,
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

/** Frequently asked question of one site. */
export const faqSchema = z.object({
    id: idSchema,
    site: siteSchema,
    question: singleLine({ max: 300 }),
    answer: markdownSchema,
    topic: nameSchema.nullable(),
    position: positionSchema,
    status: publicationStatusSchema,
    ...trashFields
});
export type Faq = z.infer<typeof faqSchema>;

const editable = faqSchema.omit({
    id: true,
    status: true,
    createdAt: true,
    updatedAt: true,
    deletedAt: true
});

export const faqInsertSchema = editable.partial({ topic: true, position: true }).strict();
export type FaqInsert = z.infer<typeof faqInsertSchema>;

export const faqUpdateSchema = asUpdate({
    object: editable.omit({ site: true }).partial().strict()
});
export type FaqUpdate = z.infer<typeof faqUpdateSchema>;

export const faqIdParamsSchema = idParamsSchema;

export const faqListQuerySchema = z.object({
    ...paginationFields,
    ...trashQueryFields,
    q: searchQuerySchema,
    site: siteSchema.optional(),
    status: publicationStatusSchema.optional()
});
export type FaqListQuery = z.infer<typeof faqListQuerySchema>;

export const faqAdminResponseSchema = faqSchema.meta({ id: 'FaqAdmin' });
export type FaqAdminResponse = z.infer<typeof faqAdminResponseSchema>;

export const faqListResponseSchema = pageOf({ item: faqAdminResponseSchema }).meta({
    id: 'FaqAdminList'
});
export type FaqListResponse = z.infer<typeof faqListResponseSchema>;

export const faqPublicResponseSchema = z
    .object({
        id: idSchema,
        question: z.string(),
        answer: markdownSchema,
        topic: nameSchema.nullable()
    })
    .meta({ id: 'Faq' });
export type FaqPublicResponse = z.infer<typeof faqPublicResponseSchema>;

export const faqPublicListResponseSchema = listOf({ item: faqPublicResponseSchema }).meta({
    id: 'FaqList'
});
export type FaqPublicListResponse = z.infer<typeof faqPublicListResponseSchema>;
