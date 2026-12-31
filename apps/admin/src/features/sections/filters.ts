import { newsKindSchema, siteSchema } from '@repo/schemas';
import { z } from 'zod';
import { contentFilterFields } from '../content/content.api.ts';

/** Filters of what is shared by both sites, as they appear in the address. */
export const sharedFiltersSchema = z.object(contentFilterFields);

/** Filters of what belongs to one site. */
export const siteFiltersSchema = z.object({
    ...contentFilterFields,
    sitio: siteSchema.optional().catch(undefined)
});
export type SiteFilters = z.infer<typeof siteFiltersSchema>;

export const newsFiltersSchema = siteFiltersSchema.extend({
    tipo: newsKindSchema.optional().catch(undefined)
});
export type NewsFilters = z.infer<typeof newsFiltersSchema>;
