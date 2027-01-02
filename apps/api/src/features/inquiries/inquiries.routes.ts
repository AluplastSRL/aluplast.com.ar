import {
    inquiryAdminResponseSchema,
    inquiryIdParamsSchema,
    inquiryInsertResponseSchema,
    inquiryInsertSchema,
    inquiryListQuerySchema,
    inquiryListResponseSchema
} from '@repo/schemas';
import type { AppServices } from '../../core/context.ts';
import { registerEdit } from '../../core/edit-routes.ts';
import { rateLimit } from '../../core/rate-limit.ts';
import { adminRoute, createRouter, jsonBody, publicRoute } from '../../core/router.ts';
import {
    changeInquiryStatus,
    getInquiry,
    listInquiries,
    receiveInquiry
} from './inquiries.service.ts';

const tag = 'Consultas';
const params = inquiryIdParamsSchema;

/** Reception of the contact form and its follow-up in the panel. */
export function createInquiryRoutes({ services }: { readonly services: AppServices }) {
    const { db } = services;
    const router = createRouter();

    router.use('/inquiries', rateLimit({ limit: 10, windowMs: 10 * 60_000 }));
    router.openapi(
        publicRoute({
            method: 'post',
            path: '/inquiries',
            tag: 'Sitio: consultas',
            summary: 'Enviar una consulta',
            request: { body: jsonBody({ schema: inquiryInsertSchema }) },
            response: inquiryInsertResponseSchema
        }),
        async (c) => c.json(await receiveInquiry({ services, input: c.req.valid('json') }), 200)
    );
    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/inquiries',
            tag,
            permission: 'inquiries:read',
            summary: 'Listado, de la más reciente a la más antigua',
            request: { query: inquiryListQuerySchema },
            response: inquiryListResponseSchema
        }),
        async (c) => c.json(await listInquiries({ db, query: c.req.valid('query') }), 200)
    );
    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/inquiries/{id}',
            tag,
            permission: 'inquiries:read',
            summary: 'Una consulta',
            request: { params },
            response: inquiryAdminResponseSchema
        }),
        async (c) => c.json(await getInquiry({ db, id: c.req.valid('param').id }), 200)
    );
    for (const { name, summary, status } of [
        { name: 'answer', summary: 'Marcar como respondida', status: 'answered' },
        { name: 'reopen', summary: 'Volver a marcar como nueva', status: 'new' }
    ] as const) {
        registerEdit({
            router,
            method: 'post',
            path: `/admin/inquiries/{id}/${name}`,
            tag,
            permission: 'inquiries:write',
            summary,
            params,
            response: inquiryAdminResponseSchema,
            run: ({ actorId, params: { id } }) => changeInquiryStatus({ db, actorId, id, status })
        });
    }
    return router;
}
