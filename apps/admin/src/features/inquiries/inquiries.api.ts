import {
    type InquiryAdminResponse,
    inquiryAdminResponseSchema,
    inquiryListResponseSchema,
    inquiryStatusSchema,
    siteSchema
} from '@repo/schemas';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '../../lib/api-client.ts';

const PATH = '/api/v1/admin/inquiries';

/** Inquiries arrive by themselves, so the pages ask again while they are visible. */
const REFRESH_MS = 60_000;

export const INQUIRIES_KEY = ['inquiries'] as const;

/** Filters of the list, as they appear in the address. Invalid ones are ignored. */
export const inquiryFiltersSchema = z.object({
    q: z.string().trim().max(100).optional().catch(undefined),
    estado: inquiryStatusSchema.optional().catch(undefined),
    sitio: siteSchema.optional().catch(undefined),
    page: z.number().int().min(1).optional().catch(undefined)
});
export type InquiryFilters = z.infer<typeof inquiryFiltersSchema>;

/** Page of inquiries that match the filters, most recent first. */
export const inquiriesQuery = ({
    filters: { q, estado, sitio, page },
    pageSize
}: {
    readonly filters: InquiryFilters;
    readonly pageSize?: number;
}) => {
    const query = { q, status: estado, site: sitio, page, pageSize };
    return queryOptions({
        queryKey: [...INQUIRIES_KEY, 'list', query],
        placeholderData: keepPreviousData,
        refetchInterval: REFRESH_MS,
        queryFn: ({ signal }) =>
            apiRequest({ path: PATH, query, schema: inquiryListResponseSchema, signal })
    });
};

/** One inquiry. */
export const inquiryQuery = ({ id }: { readonly id: string }) =>
    queryOptions({
        queryKey: [...INQUIRIES_KEY, 'detail', id],
        refetchInterval: REFRESH_MS,
        queryFn: ({ signal }) =>
            apiRequest({
                path: `${PATH}/${encodeURIComponent(id)}`,
                schema: inquiryAdminResponseSchema,
                signal
            })
    });

/** Marks an inquiry as answered, or as new again. */
export const changeInquiry = ({
    id,
    step
}: {
    readonly id: string;
    readonly step: 'answer' | 'reopen';
}): Promise<InquiryAdminResponse> =>
    apiRequest({
        path: `${PATH}/${id}/${step}`,
        method: 'POST',
        schema: inquiryAdminResponseSchema
    });
