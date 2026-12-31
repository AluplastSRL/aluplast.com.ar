import {
    type AttributeInsert,
    type AttributeOptionInsert,
    type AttributeOptionUpdate,
    type AttributeUpdate,
    attributeAdminResponseSchema,
    attributeListResponseSchema,
    categoryAttributesReplaceSchema
} from '@repo/schemas';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '../../lib/api-client.ts';

const PATH = '/api/v1/admin/attributes';
const doneSchema = z.object({ done: z.literal(true) });
const schema = attributeAdminResponseSchema;

export const ATTRIBUTES_KEY = ['attributes'] as const;

/** Every attribute with its options, in order. There are few, so there are no pages. */
export const attributesQuery = queryOptions({
    queryKey: [...ATTRIBUTES_KEY, 'list'],
    queryFn: async ({ signal }) =>
        (await apiRequest({ path: PATH, schema: attributeListResponseSchema, signal })).items
});

export const attributeQuery = ({ id }: { readonly id: string }) =>
    queryOptions({
        queryKey: [...ATTRIBUTES_KEY, 'detail', id],
        queryFn: ({ signal }) => apiRequest({ path: `${PATH}/${id}`, schema, signal })
    });

export const createAttribute = (values: AttributeInsert) =>
    apiRequest({ path: PATH, method: 'POST', body: values, schema });

export const updateAttribute = ({
    id,
    values
}: {
    readonly id: string;
    readonly values: AttributeUpdate;
}) => apiRequest({ path: `${PATH}/${id}`, method: 'PATCH', body: values, schema });

/** Deletes it for good: attributes have no trash. */
export const deleteAttribute = ({ id }: { readonly id: string }) =>
    apiRequest({ path: `${PATH}/${id}`, method: 'DELETE', schema });

export async function reorderAttributes({
    ids
}: {
    readonly ids: readonly string[];
}): Promise<void> {
    await apiRequest({
        path: `${PATH}/reorder`,
        method: 'POST',
        body: { ids },
        schema: doneSchema
    });
}

export const addOption = ({
    id,
    values
}: {
    readonly id: string;
    readonly values: AttributeOptionInsert;
}) => apiRequest({ path: `${PATH}/${id}/options`, method: 'POST', body: values, schema });

export const updateOption = ({
    id,
    optionId,
    values
}: {
    readonly id: string;
    readonly optionId: string;
    readonly values: AttributeOptionUpdate;
}) =>
    apiRequest({
        path: `${PATH}/${id}/options/${optionId}`,
        method: 'PATCH',
        body: values,
        schema
    });

export const deleteOption = ({
    id,
    optionId
}: {
    readonly id: string;
    readonly optionId: string;
}) => apiRequest({ path: `${PATH}/${id}/options/${optionId}`, method: 'DELETE', schema });

export const reorderOptions = ({
    id,
    ids
}: {
    readonly id: string;
    readonly ids: readonly string[];
}) => apiRequest({ path: `${PATH}/${id}/options/reorder`, method: 'POST', body: { ids }, schema });

/** Filters that a category offers, in order. */
export const categoryAttributesQuery = ({ id }: { readonly id: string }) =>
    queryOptions({
        queryKey: [...ATTRIBUTES_KEY, 'category', id],
        queryFn: async ({ signal }) =>
            (
                await apiRequest({
                    path: `/api/v1/admin/categories/${id}/attributes`,
                    schema: categoryAttributesReplaceSchema,
                    signal
                })
            ).attributeIds
    });

export async function replaceCategoryAttributes({
    id,
    attributeIds
}: {
    readonly id: string;
    readonly attributeIds: readonly string[];
}): Promise<string[]> {
    const saved = await apiRequest({
        path: `/api/v1/admin/categories/${id}/attributes`,
        method: 'PUT',
        body: { attributeIds },
        schema: categoryAttributesReplaceSchema
    });
    return saved.attributeIds;
}
