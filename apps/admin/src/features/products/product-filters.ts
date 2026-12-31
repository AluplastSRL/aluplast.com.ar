import { siteSchema } from '@repo/schemas';
import { z } from 'zod';
import { contentFilterFields } from '../content/content.api.ts';

const id = z.uuid().optional().catch(undefined);

/** Filters of the list, as they appear in the address. */
export const productFiltersSchema = z.object({
    ...contentFilterFields,
    sitio: siteSchema.optional().catch(undefined),
    categoria: id,
    linea: id
});
export type ProductFilters = z.infer<typeof productFiltersSchema>;

const TAB_IDS = [
    'general',
    'sitios',
    'lineas',
    'modelos',
    'variantes',
    'archivos',
    'filtros',
    'relacionados'
] as const;
/** Tabs of the editor. */
export type TabId = (typeof TAB_IDS)[number];

/** The open tab is in the address, to share it or go back to it. */
export const productTabSchema = z.object({
    pestana: z.enum(TAB_IDS).optional().catch(undefined)
});
