import {
    emailKindSchema,
    emailOutboxListResponseSchema,
    emailOutboxResponseSchema,
    emailStatusSchema
} from '@repo/schemas';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '../../lib/api-client.ts';

const PATH = '/api/v1/admin/email-outbox';

export const EMAILS_KEY = ['emails'] as const;

/** Filters of the list, as they appear in the address. Invalid ones are ignored. */
export const emailFiltersSchema = z.object({
    estado: emailStatusSchema.optional().catch(undefined),
    tipo: emailKindSchema.optional().catch(undefined),
    page: z.number().int().min(1).optional().catch(undefined)
});
export type EmailFilters = z.infer<typeof emailFiltersSchema>;

/** Page of emails, most recent first. They are sent by themselves, so it asks again. */
export const emailsQuery = ({
    filters: { estado, tipo, page },
    pageSize
}: {
    readonly filters: EmailFilters;
    readonly pageSize?: number;
}) => {
    const query = { status: estado, kind: tipo, page, pageSize };
    return queryOptions({
        queryKey: [...EMAILS_KEY, query],
        placeholderData: keepPreviousData,
        refetchInterval: 60_000,
        queryFn: ({ signal }) =>
            apiRequest({ path: PATH, query, schema: emailOutboxListResponseSchema, signal })
    });
};

/** Puts a failed email back in the queue. */
export const retryEmail = ({ id }: { readonly id: string }) =>
    apiRequest({
        path: `${PATH}/${id}/retry`,
        method: 'POST',
        schema: emailOutboxResponseSchema
    });
