import type { PublicationStatus } from '@repo/schemas';
import { publicationStatusSchema } from '@repo/schemas';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '../../lib/api-client.ts';

/** What every kind of content has. */
export interface ContentRow {
    readonly id: string;
    readonly name: string;
    readonly status: PublicationStatus;
    readonly deletedAt: string | null;
}

export interface ContentPage<TRow> {
    readonly items: TRow[];
    readonly total: number;
    readonly page: number;
    readonly pageSize: number;
}

export type ContentAction = 'publish' | 'archive' | 'trash' | 'restore' | 'purge';

export type QueryFilters = Readonly<Record<string, string | undefined>>;

const doneSchema = z.object({ done: z.literal(true) });

/** Largest page of the API. */
const FULL_PAGE = 100;

/** Filters shared by every list, as they appear in the address. Invalid ones are ignored. */
export const contentFilterFields = {
    q: z.string().trim().max(100).optional().catch(undefined),
    estado: z
        .enum([...publicationStatusSchema.options, 'trash'])
        .optional()
        .catch(undefined),
    page: z.number().int().min(1).optional().catch(undefined)
};
export type ContentFilters = z.infer<z.ZodObject<typeof contentFilterFields>>;

/** Shared filters as the API expects them. The trash is one more state for the person. */
export function toContentQuery({ filters: { q, estado, page } }: { filters: ContentFilters }) {
    return estado === 'trash' ? { q, page, deleted: true } : { q, page, status: estado };
}

/** Requests of one kind of content. All of them have the same routes in the API. */
export function createContentApi<TRow extends ContentRow>({
    path,
    item,
    list
}: {
    readonly path: string;
    readonly item: z.ZodType<TRow>;
    readonly list: z.ZodType<ContentPage<TRow>>;
}) {
    const url = `/api/v1/admin/${path}`;
    const key = [path] as const;

    const readPage = ({
        query,
        signal
    }: {
        readonly query: Readonly<Record<string, string | number | boolean | undefined>>;
        readonly signal: AbortSignal;
    }) => apiRequest({ path: url, query, schema: list, signal });

    return {
        key,
        /** Page of the list. `extra` has the filters of this kind of content. */
        listQuery: ({
            filters,
            extra = {}
        }: {
            readonly filters: ContentFilters;
            readonly extra?: QueryFilters;
        }) => {
            const query = { ...toContentQuery({ filters }), ...extra };
            return queryOptions({
                queryKey: [...key, 'list', query],
                placeholderData: keepPreviousData,
                queryFn: ({ signal }) => readPage({ query, signal })
            });
        },
        /** How many rows outside the trash have one state. */
        countQuery: ({ status }: { readonly status: PublicationStatus }) =>
            queryOptions({
                queryKey: [...key, 'count', status],
                queryFn: async ({ signal }) => {
                    const { total } = await readPage({ query: { status, pageSize: 1 }, signal });
                    return total;
                }
            }),
        /** Every row outside the trash, for selectors and for sorting. */
        allQuery: ({ extra = {} }: { readonly extra?: QueryFilters } = {}) =>
            queryOptions({
                queryKey: [...key, 'all', extra],
                queryFn: async ({ signal }) => {
                    const rows = new Map<string, TRow>();
                    for (let page = 1; ; page += 1) {
                        const query = { ...extra, page, pageSize: FULL_PAGE };
                        const { items } = await readPage({ query, signal });
                        for (const row of items) rows.set(row.id, row);
                        if (items.length < FULL_PAGE) return [...rows.values()];
                    }
                }
            }),
        detailQuery: ({ id }: { readonly id: string }) =>
            queryOptions({
                queryKey: [...key, 'detail', id],
                queryFn: ({ signal }) => apiRequest({ path: `${url}/${id}`, schema: item, signal })
            }),
        create: ({ values }: { readonly values: object }) =>
            apiRequest({ path: url, method: 'POST', body: values, schema: item }),
        update: ({ id, values }: { readonly id: string; readonly values: object }) =>
            apiRequest({ path: `${url}/${id}`, method: 'PATCH', body: values, schema: item }),
        run: async ({
            id,
            action
        }: {
            readonly id: string;
            readonly action: ContentAction;
        }): Promise<void> => {
            const target = `${url}/${id}`;
            if (action === 'trash') {
                await apiRequest({ path: target, method: 'DELETE', schema: doneSchema });
            } else {
                const schema = action === 'purge' ? doneSchema : item;
                await apiRequest({ path: `${target}/${action}`, method: 'POST', schema });
            }
        },
        /** Replaces the photos and videos. Only projects and news have them. */
        replaceGallery: ({
            id,
            mediaIds
        }: {
            readonly id: string;
            readonly mediaIds: readonly string[];
        }) =>
            apiRequest({
                path: `${url}/${id}/media`,
                method: 'PUT',
                body: { mediaIds },
                schema: item
            }),
        reorder: async ({ ids }: { readonly ids: readonly string[] }): Promise<void> => {
            await apiRequest({
                path: `${url}/reorder`,
                method: 'POST',
                body: { ids },
                schema: doneSchema
            });
        }
    };
}

export type ContentApi<TRow extends ContentRow> = ReturnType<typeof createContentApi<TRow>>;
