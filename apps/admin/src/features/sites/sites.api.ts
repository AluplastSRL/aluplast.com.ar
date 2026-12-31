import {
    type Site,
    type SiteContentAdminResponse,
    type SiteContentKey,
    siteContentAdminResponseSchema,
    siteContentListResponseSchema
} from '@repo/schemas';
import { queryOptions } from '@tanstack/react-query';
import { apiRequest } from '../../lib/api-client.ts';

const pathOf = ({ site }: { readonly site: Site }) => `/api/v1/admin/sites/${site}/contents`;

/** Blocks of one site that were filled at least once. */
export const siteContentsQuery = ({ site }: { readonly site: Site }) =>
    queryOptions({
        queryKey: ['site-contents', site],
        queryFn: async ({ signal }) => {
            const path = pathOf({ site });
            const { items } = await apiRequest({
                path,
                schema: siteContentListResponseSchema,
                signal
            });
            return items;
        }
    });

export const findBlock = ({
    items,
    key
}: {
    readonly items: readonly SiteContentAdminResponse[];
    readonly key: SiteContentKey;
}): SiteContentAdminResponse | null => items.find((row) => row.key === key) ?? null;

/** Creates or replaces a whole block. The site shows it at once. */
export const replaceBlock = ({
    site,
    key,
    data
}: {
    readonly site: Site;
    readonly key: SiteContentKey;
    readonly data: object;
}) =>
    apiRequest({
        path: `${pathOf({ site })}/${key}`,
        method: 'PUT',
        body: { data },
        schema: siteContentAdminResponseSchema
    });
