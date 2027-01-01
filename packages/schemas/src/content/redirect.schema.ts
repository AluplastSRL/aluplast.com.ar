import { z } from 'zod';
import { freeText, idSchema, timestampFields, timestampSchema } from '../common/fields.ts';
import {
    asUpdate,
    idParamsSchema,
    pageOf,
    paginationFields,
    searchQuerySchema
} from '../common/http.ts';
import { redirectOriginSchema, siteSchema } from '../enums.ts';

/** Old path. It can end in `.html`; the API adds the final slash to the others. */
export const redirectSourcePathSchema = z
    .string()
    .max(500)
    .regex(/^\/(?![/\\])[^\s?#\\]*$/, 'Must be a path without query')
    .refine((path) => !/%(?:2f|5c|3f|23)/i.test(path), { message: 'Must not hide a separator' });

/** New path: no `.html` and always with a trailing slash. */
export const redirectTargetPathSchema = redirectSourcePathSchema
    .regex(/\/$/, 'Must end with a slash')
    .refine((path) => !path.includes('.html'), { message: 'Must not contain .html' });

/** Permanent redirect (301) inside one site. */
export const redirectSchema = z.object({
    id: idSchema,
    site: siteSchema,
    fromPath: redirectSourcePathSchema,
    toPath: redirectTargetPathSchema,
    origin: redirectOriginSchema,
    note: freeText({ max: 500 }).nullable(),
    ...timestampFields
});
export type Redirect = z.infer<typeof redirectSchema>;

const editable = redirectSchema.omit({
    id: true,
    origin: true,
    createdAt: true,
    updatedAt: true
});

const samePathIssue = { path: ['toPath'], message: 'Must be different from the old path' };

/** Duplicated legacy addresses must be reviewed in Search Console before redirecting. */
export const redirectInsertSchema = editable
    .partial({ note: true })
    .strict()
    .refine((value) => value.fromPath !== value.toPath, samePathIssue);
export type RedirectInsert = z.infer<typeof redirectInsertSchema>;

/** The service also compares a single path with the stored one. */
export const redirectUpdateSchema = asUpdate({
    object: editable.omit({ site: true }).partial().strict()
}).refine((value) => value.toPath === undefined || value.fromPath !== value.toPath, samePathIssue);
export type RedirectUpdate = z.infer<typeof redirectUpdateSchema>;

export const redirectIdParamsSchema = idParamsSchema;

export const redirectListQuerySchema = z.object({
    ...paginationFields,
    q: searchQuerySchema,
    site: siteSchema.optional(),
    origin: redirectOriginSchema.optional()
});
export type RedirectListQuery = z.infer<typeof redirectListQuerySchema>;

export const redirectAdminResponseSchema = redirectSchema.meta({ id: 'RedirectAdmin' });
export type RedirectAdminResponse = z.infer<typeof redirectAdminResponseSchema>;

export const redirectListResponseSchema = pageOf({ item: redirectAdminResponseSchema }).meta({
    id: 'RedirectAdminList'
});
export type RedirectListResponse = z.infer<typeof redirectListResponseSchema>;

/** Every redirect of a site, for its server to apply. */
export const redirectsPublicResponseSchema = z
    .object({ items: z.array(z.object({ fromPath: z.string(), toPath: z.string() })) })
    .meta({ id: 'Redirects' });
export type RedirectsPublicResponse = z.infer<typeof redirectsPublicResponseSchema>;

export const SITEMAP_KINDS = [
    'category',
    'product',
    'project',
    'news',
    'service',
    'branch'
] as const;

/** Published pages of a site. Each site builds the final address from kind and slug. */
export const sitemapResponseSchema = z
    .object({
        items: z.array(
            z.object({
                kind: z.enum(SITEMAP_KINDS),
                slug: z.string(),
                updatedAt: timestampSchema
            })
        )
    })
    .meta({ id: 'Sitemap' });
export type SitemapResponse = z.infer<typeof sitemapResponseSchema>;
