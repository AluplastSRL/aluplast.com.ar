import { z } from 'zod';
import { idSchema, timestampSchema } from '../common/fields.ts';
import { pageOf, paginationFields } from '../common/http.ts';
import { auditActionSchema, siteSchema } from '../enums.ts';

/** Kinds of entity that leave a trace when they change. */
export const AUDIT_ENTITIES = [
    'product',
    'product_publication',
    'category',
    'line',
    'finish',
    'attribute',
    'media',
    'project',
    'news_item',
    'service',
    'branch',
    'partner',
    'faq',
    'review',
    'site_content',
    'redirect',
    'order',
    'inquiry',
    'user',
    'email'
] as const;
export const auditEntitySchema = z.enum(AUDIT_ENTITIES);
export type AuditEntity = z.infer<typeof auditEntitySchema>;

/** Changed fields with their previous and new values. */
export const auditChangesSchema = z.record(
    z.string(),
    z.object({ from: z.unknown(), to: z.unknown() })
);
export type AuditChanges = z.infer<typeof auditChangesSchema>;

/** Who did what and when. Orders and users are recorded without personal data. */
export const auditEventSchema = z.object({
    id: idSchema,
    actorId: idSchema.nullable(),
    action: auditActionSchema,
    entity: auditEntitySchema,
    entityId: z.string().nullable(),
    changes: auditChangesSchema.nullable(),
    createdAt: timestampSchema
});
export type AuditEvent = z.infer<typeof auditEventSchema>;

export const auditListQuerySchema = z.object({
    ...paginationFields,
    actorId: idSchema.optional(),
    action: auditActionSchema.optional(),
    entity: auditEntitySchema.optional(),
    entityId: z.string().max(100).optional()
});
export type AuditListQuery = z.infer<typeof auditListQuerySchema>;

/**
 * What an event is about, as it is called today. `id` is the one of the item whose page
 * shows it: the product, for a publication. It is `null` when the item was deleted for good.
 */
export const auditSubjectSchema = z.object({
    id: idSchema.nullable(),
    name: z.string().nullable(),
    site: siteSchema.nullable()
});
export type AuditSubject = z.infer<typeof auditSubjectSchema>;

export const auditEventResponseSchema = auditEventSchema
    .extend({
        actor: z.object({ id: idSchema, name: z.string() }).nullable(),
        subject: auditSubjectSchema.nullable()
    })
    .meta({ id: 'AuditEvent' });
export type AuditEventResponse = z.infer<typeof auditEventResponseSchema>;

export const auditListResponseSchema = pageOf({ item: auditEventResponseSchema }).meta({
    id: 'AuditEventList'
});
export type AuditListResponse = z.infer<typeof auditListResponseSchema>;
