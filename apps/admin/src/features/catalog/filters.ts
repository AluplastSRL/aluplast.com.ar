import { finishKindSchema, siteSchema } from '@repo/schemas';
import { z } from 'zod';
import { contentFilterFields } from '../content/content.api.ts';

/** Filters of the lines, as they appear in the address. */
export const lineFiltersSchema = z.object(contentFilterFields);

/** Filters of the colors and fabrics, as they appear in the address. */
export const finishFiltersSchema = z.object({
    ...contentFilterFields,
    tipo: finishKindSchema.optional().catch(undefined)
});
export type FinishFilters = z.infer<typeof finishFiltersSchema>;

/** Filters of the categories, as they appear in the address. */
export const categoryFiltersSchema = z.object({
    ...contentFilterFields,
    sitio: siteSchema.optional().catch(undefined)
});
export type CategoryFilters = z.infer<typeof categoryFiltersSchema>;
