import { finishKindSchema, siteSchema } from '@repo/schemas';
import { z } from 'zod';
import { contentFilterFields } from '../content/content.api.ts';

const sitio = siteSchema.optional().catch(undefined);

/** Filters of the lines and the categories, as they appear in the address. */
export const catalogFiltersSchema = z.object({ ...contentFilterFields, sitio });
export type CatalogFilters = z.infer<typeof catalogFiltersSchema>;

/** Filters of the colors and fabrics, as they appear in the address. */
export const finishFiltersSchema = z.object({
    ...contentFilterFields,
    sitio,
    tipo: finishKindSchema.optional().catch(undefined)
});
export type FinishFilters = z.infer<typeof finishFiltersSchema>;
