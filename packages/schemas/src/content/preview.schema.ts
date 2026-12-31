import { z } from 'zod';
import { idSchema, timestampSchema } from '../common/fields.ts';
import { siteSchema } from '../enums.ts';

/** Content with its own page, which can be seen before publishing it. */
export const PREVIEW_ENTITIES = ['product', 'project', 'news', 'service', 'branch'] as const;
export const previewEntitySchema = z.enum(PREVIEW_ENTITIES);
export type PreviewEntity = z.infer<typeof previewEntitySchema>;

/** Asks for a preview link. The site decides which publication and design to use. */
export const previewInsertSchema = z.strictObject({
    site: siteSchema,
    entity: previewEntitySchema,
    id: idSchema
});
export type PreviewInsert = z.infer<typeof previewInsertSchema>;

/** Signed token that expires soon. It only allows reading that single page. */
export const previewResponseSchema = z
    .object({ token: z.string(), expiresAt: timestampSchema })
    .meta({ id: 'Preview' });
export type PreviewResponse = z.infer<typeof previewResponseSchema>;

export const previewTokenParamsSchema = z.object({
    entity: previewEntitySchema,
    token: z.string().min(1).max(1000)
});
export type PreviewTokenParams = z.infer<typeof previewTokenParamsSchema>;
