import {
    auditActionSchema,
    auditEntitySchema,
    auditListResponseSchema,
    idSchema,
    userListResponseSchema
} from '@repo/schemas';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '../../lib/api-client.ts';

/** Filters of the list, as they appear in the address. Invalid ones are ignored. */
export const auditFiltersSchema = z.object({
    tipo: auditEntitySchema.optional().catch(undefined),
    accion: auditActionSchema.optional().catch(undefined),
    persona: idSchema.optional().catch(undefined),
    /** History of one item. */
    elemento: idSchema.optional().catch(undefined),
    page: z.number().int().min(1).optional().catch(undefined)
});
export type AuditFilters = z.infer<typeof auditFiltersSchema>;

/** Page of events that match the filters, most recent first. */
export const auditQuery = ({
    filters: { tipo, accion, persona, elemento, page }
}: {
    readonly filters: AuditFilters;
}) => {
    const query = { entity: tipo, action: accion, actorId: persona, entityId: elemento, page };
    return queryOptions({
        queryKey: ['audit', query],
        placeholderData: keepPreviousData,
        queryFn: ({ signal }) =>
            apiRequest({
                path: '/api/v1/admin/audit-events',
                query,
                schema: auditListResponseSchema,
                signal
            })
    });
};

/** People who can appear in the history. */
export const auditPeopleQuery = queryOptions({
    queryKey: ['users', 'people'],
    queryFn: async ({ signal }) => {
        const { items } = await apiRequest({
            path: '/api/v1/admin/users',
            query: { pageSize: 100 },
            schema: userListResponseSchema,
            signal
        });
        return items;
    }
});
