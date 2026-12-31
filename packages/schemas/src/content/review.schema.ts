import { z } from 'zod';
import {
    freeText,
    idSchema,
    nameSchema,
    positionSchema,
    timestampSchema,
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
import { publicationStatusSchema, reviewSourceSchema } from '../enums.ts';

/** Customer review, copied by hand until the Google access exists. */
export const reviewSchema = z.object({
    id: idSchema,
    source: reviewSourceSchema,
    authorName: nameSchema,
    rating: z.int().min(1).max(5),
    text: freeText({ max: 4000 }).nullable(),
    reviewedAt: timestampSchema.nullable(),
    sourceUrl: webUrlSchema.nullable(),
    branchId: idSchema.nullable(),
    position: positionSchema,
    status: publicationStatusSchema,
    ...trashFields
});
export type Review = z.infer<typeof reviewSchema>;

const editable = reviewSchema.omit({
    id: true,
    status: true,
    createdAt: true,
    updatedAt: true,
    deletedAt: true
});

export const reviewInsertSchema = editable
    .partial({ text: true, reviewedAt: true, sourceUrl: true, branchId: true, position: true })
    .strict();
export type ReviewInsert = z.infer<typeof reviewInsertSchema>;

export const reviewUpdateSchema = asUpdate({ object: editable.partial().strict() });
export type ReviewUpdate = z.infer<typeof reviewUpdateSchema>;

export const reviewIdParamsSchema = idParamsSchema;

export const reviewListQuerySchema = z.object({
    ...paginationFields,
    ...trashQueryFields,
    q: searchQuerySchema,
    branchId: idSchema.optional(),
    status: publicationStatusSchema.optional()
});
export type ReviewListQuery = z.infer<typeof reviewListQuerySchema>;

export const reviewAdminResponseSchema = reviewSchema.meta({ id: 'ReviewAdmin' });
export type ReviewAdminResponse = z.infer<typeof reviewAdminResponseSchema>;

export const reviewListResponseSchema = pageOf({ item: reviewAdminResponseSchema }).meta({
    id: 'ReviewAdminList'
});
export type ReviewListResponse = z.infer<typeof reviewListResponseSchema>;

export const reviewPublicResponseSchema = z
    .object({
        id: idSchema,
        source: reviewSourceSchema,
        authorName: nameSchema,
        rating: z.int().min(1).max(5),
        text: z.string().nullable(),
        reviewedAt: timestampSchema.nullable(),
        sourceUrl: z.string().nullable(),
        branchId: idSchema.nullable()
    })
    .meta({ id: 'Review' });
export type ReviewPublicResponse = z.infer<typeof reviewPublicResponseSchema>;

export const reviewPublicListResponseSchema = listOf({ item: reviewPublicResponseSchema }).meta({
    id: 'ReviewList'
});
export type ReviewPublicListResponse = z.infer<typeof reviewPublicListResponseSchema>;
