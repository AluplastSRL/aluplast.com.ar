import {
    type RedirectAdminResponse,
    type RedirectInsert,
    redirectAdminResponseSchema,
    redirectListResponseSchema,
    redirectOriginSchema,
    siteSchema
} from '@repo/schemas';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '../../lib/api-client.ts';

const PATH = '/api/v1/admin/redirects';

export const REDIRECTS_KEY = ['redirects'] as const;

/** Filters of the list, as they appear in the address. Invalid ones are ignored. */
export const redirectFiltersSchema = z.object({
    q: z.string().trim().max(100).optional().catch(undefined),
    sitio: siteSchema.optional().catch(undefined),
    origen: redirectOriginSchema.optional().catch(undefined),
    page: z.number().int().min(1).optional().catch(undefined)
});
export type RedirectFilters = z.infer<typeof redirectFiltersSchema>;

export const redirectsQuery = ({
    filters: { q, sitio, origen, page }
}: {
    readonly filters: RedirectFilters;
}) => {
    const query = { q, site: sitio, origin: origen, page };
    return queryOptions({
        queryKey: [...REDIRECTS_KEY, query],
        placeholderData: keepPreviousData,
        queryFn: ({ signal }) =>
            apiRequest({ path: PATH, query, schema: redirectListResponseSchema, signal })
    });
};

/** Creates a redirect, or changes one if `id` is given. */
export const saveRedirect = ({
    id,
    values
}: {
    readonly id: string | null;
    readonly values: Partial<RedirectInsert>;
}): Promise<RedirectAdminResponse> =>
    apiRequest({
        path: id === null ? PATH : `${PATH}/${id}`,
        method: id === null ? 'POST' : 'PATCH',
        body: values,
        schema: redirectAdminResponseSchema
    });

export const deleteRedirect = ({ id }: { readonly id: string }) =>
    apiRequest({
        path: `${PATH}/${id}`,
        method: 'DELETE',
        schema: redirectAdminResponseSchema
    });
