import { z } from 'zod';
import { siteSchema } from '../enums.ts';
import { idSchema, singleLine, slugSchema } from './fields.ts';

/** Path parameters of every route that targets one entity: detail, update, delete. */
export const idParamsSchema = z.object({ id: idSchema });
export type IdParams = z.infer<typeof idParamsSchema>;

/** Parameters of the public routes, which always belong to one site. */
export const siteParamsSchema = z.object({ site: siteSchema });
export type SiteParams = z.infer<typeof siteParamsSchema>;
export const siteSlugParamsSchema = z.object({ site: siteSchema, slug: slugSchema });
export type SiteSlugParams = z.infer<typeof siteSlugParamsSchema>;

/** Boolean query parameter. Only the literal texts `true` and `false` are accepted. */
export const booleanQuerySchema = z.enum(['true', 'false']).transform((value) => value === 'true');

/** Query parameters shared by every paginated list. */
export const paginationFields = {
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(24)
};

/** Free text search over the fields that each list documents. */
export const searchQuerySchema = singleLine({ max: 100 }).optional();

/** Panel lists show live rows by default; `deleted=true` lists the trash instead. */
export const trashQueryFields = { deleted: booleanQuerySchema.optional() };

/** Builds the response schema of a paginated list. */
export function pageOf<TItem extends z.ZodType>({ item }: { readonly item: TItem }) {
    return z.object({
        items: z.array(item),
        total: z.int().min(0),
        page: z.int().min(1),
        pageSize: z.int().min(1)
    });
}

/** Builds the response schema of a short list that is served complete. */
export function listOf<TItem extends z.ZodType>({ item }: { readonly item: TItem }) {
    return z.object({ items: z.array(item) });
}

/** Rejects an update without changes. The object must already be partial and strict. */
export function asUpdate<TObject extends z.ZodObject>({ object }: { readonly object: TObject }) {
    return object.refine((value) => Object.keys(value).length > 0, {
        message: 'At least one field is required'
    });
}

/** Full order of a list, from first to last. */
export const reorderSchema = z.strictObject({
    ids: z
        .array(idSchema)
        .min(1)
        .max(500)
        .refine((ids) => new Set(ids).size === ids.length, { message: 'Ids must be unique' })
});
export type Reorder = z.infer<typeof reorderSchema>;

/** Stable error codes. Clients translate them; messages are for developers. */
export const ERROR_CODES = [
    'validation_failed',
    'unauthenticated',
    'forbidden',
    'not_found',
    'conflict',
    'payload_too_large',
    'rate_limited',
    'unavailable',
    'internal'
] as const;
export const errorCodeSchema = z.enum(ERROR_CODES);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

/** Body of every failed response. `fields` lists rejected inputs without their values. */
export const errorResponseSchema = z
    .object({
        error: z.object({
            code: errorCodeSchema,
            message: z.string(),
            fields: z.array(z.object({ path: z.string(), message: z.string() })).optional()
        })
    })
    .meta({ id: 'ErrorResponse' });
export type ErrorResponse = z.infer<typeof errorResponseSchema>;
