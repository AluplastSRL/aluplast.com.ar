import {
    type ProductAdminListItem,
    type ProductAdminResponse,
    productAdminListResponseSchema,
    productAdminResponseSchema,
    type Site
} from '@repo/schemas';
import { keepPreviousData, queryOptions, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '../../lib/api-client.ts';
import type { ContentAction } from '../content/content.api.ts';

const PATH = '/api/v1/admin/products';
const FULL_PAGE = 100;
const doneSchema = z.object({ done: z.literal(true) });
const schema = productAdminResponseSchema;

export const PRODUCTS_KEY = ['products'] as const;

/** Parts that are added one by one and have an order. */
export type SortablePart = 'lines' | 'models' | 'variants';

/** Parts that are saved as a whole list. */
export type ListPart = 'finishes' | 'attributes' | 'media' | 'relations';

type Query = Readonly<Record<string, string | number | boolean | undefined>>;

export const productsQuery = ({ query }: { readonly query: Query }) =>
    queryOptions({
        queryKey: [...PRODUCTS_KEY, 'list', query],
        placeholderData: keepPreviousData,
        queryFn: ({ signal }) =>
            apiRequest({ path: PATH, query, schema: productAdminListResponseSchema, signal })
    });

/** Every product outside the trash, to relate them. */
export const allProductsQuery = queryOptions({
    queryKey: [...PRODUCTS_KEY, 'all'],
    queryFn: async ({ signal }) => {
        const rows = new Map<string, ProductAdminListItem>();
        for (let page = 1; ; page += 1) {
            const { items } = await apiRequest({
                path: PATH,
                query: { page, pageSize: FULL_PAGE },
                schema: productAdminListResponseSchema,
                signal
            });
            for (const row of items) rows.set(row.id, row);
            if (items.length < FULL_PAGE) return [...rows.values()];
        }
    }
});

/** Product with all its parts. */
export const productQuery = ({ id }: { readonly id: string }) =>
    queryOptions({
        queryKey: [...PRODUCTS_KEY, 'detail', id],
        queryFn: ({ signal }) => apiRequest({ path: `${PATH}/${id}`, schema, signal })
    });

export const createProduct = ({ values }: { readonly values: object }) =>
    apiRequest({ path: PATH, method: 'POST', body: values, schema });

export const updateProduct = ({ id, values }: { readonly id: string; readonly values: object }) =>
    apiRequest({ path: `${PATH}/${id}`, method: 'PATCH', body: values, schema });

/** Moves the product to the trash, takes it out or deletes it for good. */
export async function runProductAction({
    id,
    action
}: {
    readonly id: string;
    readonly action: ContentAction;
}): Promise<void> {
    const path = `${PATH}/${id}`;
    if (action === 'trash') await apiRequest({ path, method: 'DELETE', schema });
    else if (action === 'restore') {
        await apiRequest({ path: `${path}/restore`, method: 'POST', schema });
    } else if (action === 'purge') {
        await apiRequest({ path: `${path}/purge`, method: 'POST', schema: doneSchema });
    } else throw new Error(`A product is not changed with ${action}: its publications are`);
}

interface PublicationTarget {
    readonly id: string;
    readonly site: Site;
}

export const addPublication = ({ id, values }: { readonly id: string; readonly values: object }) =>
    apiRequest({ path: `${PATH}/${id}/publications`, method: 'POST', body: values, schema });

export const updatePublication = ({
    id,
    site,
    values
}: PublicationTarget & { readonly values: object }) =>
    apiRequest({
        path: `${PATH}/${id}/publications/${site}`,
        method: 'PATCH',
        body: values,
        schema
    });

/** Publishes, hides or takes the product out of one site. */
export const runPublicationAction = ({
    id,
    site,
    action
}: PublicationTarget & { readonly action: 'publish' | 'archive' | 'remove' }) => {
    const path = `${PATH}/${id}/publications/${site}`;
    return action === 'remove'
        ? apiRequest({ path, method: 'DELETE', schema })
        : apiRequest({ path: `${path}/${action}`, method: 'POST', schema });
};

interface PartTarget {
    readonly id: string;
    readonly part: SortablePart;
}

export const addPart = ({ id, part, values }: PartTarget & { readonly values: object }) =>
    apiRequest({ path: `${PATH}/${id}/${part}`, method: 'POST', body: values, schema });

export const updatePart = ({
    id,
    part,
    partId,
    values
}: PartTarget & { readonly partId: string; readonly values: object }) =>
    apiRequest({
        path: `${PATH}/${id}/${part}/${partId}`,
        method: 'PATCH',
        body: values,
        schema
    });

export const removePart = ({ id, part, partId }: PartTarget & { readonly partId: string }) =>
    apiRequest({ path: `${PATH}/${id}/${part}/${partId}`, method: 'DELETE', schema });

export const reorderPart = ({ id, part, ids }: PartTarget & { readonly ids: readonly string[] }) =>
    apiRequest({
        path: `${PATH}/${id}/${part}/reorder`,
        method: 'POST',
        body: { ids },
        schema
    });

export const replacePart = ({
    id,
    part,
    body
}: {
    readonly id: string;
    readonly part: ListPart;
    readonly body: object;
}) => apiRequest({ path: `${PATH}/${id}/${part}`, method: 'PUT', body, schema });

/** Shows the product that a change answered, and marks the lists as out of date. */
export function useStoreProduct() {
    const queryClient = useQueryClient();
    return (saved: ProductAdminResponse): void => {
        const { queryKey } = productQuery({ id: saved.id });
        // A request that started before the change would bring back the previous data.
        void queryClient.cancelQueries({ queryKey });
        queryClient.setQueryData(queryKey, saved);
        void queryClient.invalidateQueries({ queryKey: [...PRODUCTS_KEY, 'list'] });
        void queryClient.invalidateQueries({ queryKey: [...PRODUCTS_KEY, 'all'] });
    };
}
