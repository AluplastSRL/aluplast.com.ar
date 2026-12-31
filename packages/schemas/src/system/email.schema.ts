import { z } from 'zod';
import { emailSchema, idSchema, timestampFields, timestampSchema } from '../common/fields.ts';
import { idParamsSchema, pageOf, paginationFields } from '../common/http.ts';
import { emailKindSchema, emailStatusSchema } from '../enums.ts';

/**
 * Pending email. It is saved together with the operation that causes it, so a provider
 * failure never loses the order. `payload` holds references, never tokens: the sender
 * creates the link of an invitation or a recovery at the moment of sending it.
 */
export const emailOutboxSchema = z.object({
    id: idSchema,
    kind: emailKindSchema,
    recipient: emailSchema,
    payload: z.record(z.string(), z.string()),
    /** Unique per event and recipient: it prevents sending the same email twice. */
    dedupeKey: z.string().min(1).max(500),
    status: emailStatusSchema,
    attempts: z.int().min(0),
    lastError: z.string().nullable(),
    nextAttemptAt: timestampSchema,
    sentAt: timestampSchema.nullable(),
    ...timestampFields
});
export type EmailOutbox = z.infer<typeof emailOutboxSchema>;

export const emailOutboxIdParamsSchema = idParamsSchema;

export const emailOutboxListQuerySchema = z.object({
    ...paginationFields,
    kind: emailKindSchema.optional(),
    status: emailStatusSchema.optional()
});
export type EmailOutboxListQuery = z.infer<typeof emailOutboxListQuerySchema>;

export const emailOutboxResponseSchema = emailOutboxSchema
    .omit({ payload: true, dedupeKey: true })
    .meta({ id: 'EmailOutbox' });
export type EmailOutboxResponse = z.infer<typeof emailOutboxResponseSchema>;

export const emailOutboxListResponseSchema = pageOf({ item: emailOutboxResponseSchema }).meta({
    id: 'EmailOutboxList'
});
export type EmailOutboxListResponse = z.infer<typeof emailOutboxListResponseSchema>;
