import { z } from 'zod';
import {
    emailSchema,
    freeText,
    idSchema,
    nameSchema,
    phoneSchema,
    timestampFields,
    timestampSchema
} from '../common/fields.ts';
import { idParamsSchema, pageOf, paginationFields, searchQuerySchema } from '../common/http.ts';
import { type InquiryStatus, inquiryStatusSchema, siteSchema } from '../enums.ts';

/** Message of the contact form. Repeating `idempotencyKey` never duplicates it. */
export const inquiryInsertSchema = z
    .strictObject({
        site: siteSchema,
        idempotencyKey: z.uuid(),
        name: nameSchema,
        email: emailSchema,
        phone: phoneSchema.nullable().optional(),
        message: freeText({ max: 3000 }),
        /** Hidden field: people leave it empty and automated senders fill it. */
        website: z.string().max(200).optional()
    })
    .meta({ id: 'InquiryInsert' });
export type InquiryInsert = z.infer<typeof inquiryInsertSchema>;

export const inquiryInsertResponseSchema = z
    .object({ receivedAt: timestampSchema })
    .meta({ id: 'InquiryReceipt' });
export type InquiryInsertResponse = z.infer<typeof inquiryInsertResponseSchema>;

/** Stored inquiry. It has personal data: it must never reach logs nor public responses. */
export const inquirySchema = z.object({
    id: idSchema,
    site: siteSchema,
    status: inquiryStatusSchema,
    name: nameSchema,
    email: emailSchema,
    phone: phoneSchema.nullable(),
    message: z.string(),
    idempotencyKey: z.uuid(),
    payloadHash: z.string(),
    answeredById: idSchema.nullable(),
    answeredAt: timestampSchema.nullable(),
    ...timestampFields
});
export type Inquiry = z.infer<typeof inquirySchema>;

export const inquiryIdParamsSchema = idParamsSchema;

/** The search looks at the name, the email, the phone and the message. */
export const inquiryListQuerySchema = z.object({
    ...paginationFields,
    q: searchQuerySchema,
    site: siteSchema.optional(),
    status: inquiryStatusSchema.optional()
});
export type InquiryListQuery = z.infer<typeof inquiryListQuerySchema>;

/** Panel inquiry. The idempotency data stays inside the server. */
export const inquiryAdminResponseSchema = inquirySchema
    .omit({ idempotencyKey: true, payloadHash: true })
    .extend({ answeredBy: z.object({ id: idSchema, name: z.string() }).nullable() })
    .meta({ id: 'InquiryAdmin' });
export type InquiryAdminResponse = z.infer<typeof inquiryAdminResponseSchema>;

export const inquiryListResponseSchema = pageOf({ item: inquiryAdminResponseSchema }).meta({
    id: 'InquiryAdminList'
});
export type InquiryListResponse = z.infer<typeof inquiryListResponseSchema>;

export const INQUIRY_STATUS_LABELS: Readonly<Record<InquiryStatus, string>> = {
    new: 'Nueva',
    answered: 'Respondida'
};
