import {
    type OrderAdminDetail,
    type OrderAssign,
    type OrderClose,
    orderAdminDetailSchema,
    orderAssigneeFilterSchema,
    orderAssigneeListResponseSchema,
    orderListResponseSchema,
    orderOutcomeSchema,
    orderStatusSchema,
    siteSchema
} from '@repo/schemas';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest, downloadFile } from '../../lib/api-client.ts';
import { startOfDay, toDay } from '../../lib/dates.ts';

const PATH = '/api/v1/admin/orders';

/** Orders arrive and change by themselves, so the pages ask again while they are visible. */
const REFRESH_MS = 60_000;

const daySchema = z.iso.date().optional().catch(undefined);

/** Filters of the list, as they appear in the address. Invalid values are ignored. */
export const orderFiltersSchema = z.object({
    q: z.string().trim().max(100).optional().catch(undefined),
    estado: orderStatusSchema.optional().catch(undefined),
    resultado: orderOutcomeSchema.optional().catch(undefined),
    sitio: siteSchema.optional().catch(undefined),
    vendedor: orderAssigneeFilterSchema.optional().catch(undefined),
    desde: daySchema,
    hasta: daySchema,
    page: z.number().int().min(1).optional().catch(undefined)
});
export type OrderFilters = z.infer<typeof orderFiltersSchema>;

/** A year is typed digit by digit: `0002` is not a date to search yet. */
const searchable = (day: string | undefined) =>
    day !== undefined && day >= '2000' ? day : undefined;

/** Filters as the API expects them. The last day of the range is included. */
export function toOrderQuery({ filters }: { readonly filters: OrderFilters }) {
    return {
        q: filters.q,
        status: filters.estado,
        outcome: filters.resultado,
        site: filters.sitio,
        assignee: filters.vendedor,
        from: startOfDay({ day: searchable(filters.desde) }),
        to: startOfDay({ day: searchable(filters.hasta), addDays: 1 })
    };
}

export const ORDERS_KEY = ['orders'] as const;
const LISTS_KEY = [...ORDERS_KEY, 'list'] as const;

/** Page of orders that match the filters, most recent first. */
export const ordersQuery = ({
    filters,
    pageSize
}: {
    readonly filters: OrderFilters;
    readonly pageSize?: number;
}) =>
    queryOptions({
        queryKey: [...LISTS_KEY, filters, pageSize],
        placeholderData: keepPreviousData,
        refetchInterval: REFRESH_MS,
        queryFn: ({ signal }) =>
            apiRequest({
                path: PATH,
                query: { ...toOrderQuery({ filters }), page: filters.page, pageSize },
                schema: orderListResponseSchema,
                signal
            })
    });

/** Order with its products and its history. */
export const orderQuery = ({ id }: { readonly id: string }) =>
    queryOptions({
        queryKey: [...ORDERS_KEY, 'detail', id],
        refetchInterval: REFRESH_MS,
        queryFn: ({ signal }) =>
            apiRequest({
                path: `${PATH}/${encodeURIComponent(id)}`,
                schema: orderAdminDetailSchema,
                signal
            })
    });

/** People who can receive an order. */
export const assigneesQuery = queryOptions({
    queryKey: [...ORDERS_KEY, 'assignees'],
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
        const { items } = await apiRequest({
            path: `${PATH}/assignees`,
            schema: orderAssigneeListResponseSchema,
            signal
        });
        return items;
    }
});

/** Step of the follow-up with its data. */
export type OrderStep =
    | { readonly name: 'take' | 'reopen' }
    | { readonly name: 'assign'; readonly body: OrderAssign }
    | { readonly name: 'close'; readonly body: OrderClose }
    | { readonly name: 'notes'; readonly body: { readonly note: string } };

/** Applies one step and answers the order as it was left. */
export const applyOrderStep = ({
    id,
    step
}: {
    readonly id: string;
    readonly step: OrderStep;
}): Promise<OrderAdminDetail> =>
    apiRequest({
        path: `${PATH}/${id}/${step.name}`,
        method: 'POST',
        body: 'body' in step ? step.body : undefined,
        schema: orderAdminDetailSchema
    });

/** Kinds of file, with the route that makes each one. */
const EXPORT_ROUTES = { csv: 'export', pdf: 'export-pdf' } as const;
export type ExportFormat = keyof typeof EXPORT_ROUTES;

/** Downloads the orders that match the filters. */
export const exportOrders = ({
    filters,
    format
}: {
    readonly filters: OrderFilters;
    readonly format: ExportFormat;
}) =>
    downloadFile({
        path: `${PATH}/${EXPORT_ROUTES[format]}`,
        query: toOrderQuery({ filters }),
        fileName: `pedidos-${toDay({ date: new Date() })}.${format}`
    });
