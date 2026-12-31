import {
    orderAdminDetailSchema,
    orderAssigneeListResponseSchema,
    orderAssignSchema,
    orderCloseSchema,
    orderExportQuerySchema,
    orderIdParamsSchema,
    orderInsertResponseSchema,
    orderInsertSchema,
    orderListQuerySchema,
    orderListResponseSchema,
    orderNoteInsertSchema
} from '@repo/schemas';
import type { AppServices } from '../../core/context.ts';
import { rateLimit } from '../../core/rate-limit.ts';
import {
    adminCsvRoute,
    adminRoute,
    createRouter,
    jsonBody,
    publicRoute
} from '../../core/router.ts';
import { exportOrders } from './export-orders.ts';
import {
    addNote,
    assignOrder,
    closeOrder,
    getOrder,
    listAssignees,
    listOrders,
    reopenOrder,
    takeOrder
} from './orders.service.ts';
import { receiveOrder } from './receive-order.ts';

const tag = 'Pedidos';
const params = orderIdParamsSchema;
const TEN_MINUTES = 10 * 60 * 1000;

/** Reception of orders from the sites and their follow-up in the panel. */
export function createOrderRoutes({ services }: { readonly services: AppServices }) {
    const { db } = services;
    const router = createRouter();

    router.use('/orders', rateLimit({ limit: 10, windowMs: TEN_MINUTES }));
    router.openapi(
        publicRoute({
            method: 'post',
            path: '/orders',
            tag: 'Sitio: pedidos',
            summary: 'Enviar un pedido. Los precios los calcula el servidor',
            request: { body: jsonBody({ schema: orderInsertSchema }) },
            response: orderInsertResponseSchema
        }),
        async (c) => c.json(await receiveOrder({ services, input: c.req.valid('json') }), 200)
    );

    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/orders',
            tag,
            permission: 'orders:read',
            summary: 'Listado, del más reciente al más antiguo',
            request: { query: orderListQuerySchema },
            response: orderListResponseSchema
        }),
        async (c) => c.json(await listOrders({ db, query: c.req.valid('query') }), 200)
    );
    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/orders/assignees',
            tag,
            permission: 'orders:read',
            summary: 'Personas a las que se puede asignar un pedido',
            response: orderAssigneeListResponseSchema
        }),
        async (c) => c.json({ items: await listAssignees({ db }) }, 200)
    );
    router.openapi(
        adminCsvRoute({
            path: '/admin/orders/export',
            tag,
            permission: 'orders:export',
            summary: 'Exportar en CSV con los filtros del listado',
            query: orderExportQuerySchema
        }),
        async (c) => {
            const query = c.req.valid('query');
            const csv = await exportOrders({ db, actorId: c.get('actor').id, query });
            const day = new Date().toISOString().slice(0, 10);
            return c.body(csv, 200, {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': `attachment; filename="pedidos-${day}.csv"`
            });
        }
    );
    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/orders/{id}',
            tag,
            permission: 'orders:read',
            summary: 'Pedido con productos e historial',
            request: { params },
            response: orderAdminDetailSchema
        }),
        async (c) => c.json(await getOrder({ db, id: c.req.valid('param').id }), 200)
    );

    const step = { method: 'post', tag, permission: 'orders:write' } as const;
    for (const { name, summary, run } of [
        { name: 'take', summary: 'Tomar un pedido nuevo', run: takeOrder },
        { name: 'reopen', summary: 'Reabrir un pedido cerrado', run: reopenOrder }
    ]) {
        router.openapi(
            adminRoute({
                ...step,
                path: `/admin/orders/{id}/${name}`,
                summary,
                request: { params },
                response: orderAdminDetailSchema
            }),
            async (c) =>
                c.json(await run({ db, actor: c.get('actor'), id: c.req.valid('param').id }), 200)
        );
    }
    router.openapi(
        adminRoute({
            ...step,
            path: '/admin/orders/{id}/assign',
            summary: 'Asignar a otra persona. Un administrador o el vendedor asignado',
            request: { params, body: jsonBody({ schema: orderAssignSchema }) },
            response: orderAdminDetailSchema
        }),
        async (c) => {
            const { id } = c.req.valid('param');
            const { assigneeId } = c.req.valid('json');
            return c.json(await assignOrder({ db, actor: c.get('actor'), id, assigneeId }), 200);
        }
    );
    router.openapi(
        adminRoute({
            ...step,
            path: '/admin/orders/{id}/close',
            summary: 'Cerrar con su resultado',
            request: { params, body: jsonBody({ schema: orderCloseSchema }) },
            response: orderAdminDetailSchema
        }),
        async (c) => {
            const { id } = c.req.valid('param');
            const input = c.req.valid('json');
            return c.json(await closeOrder({ db, actor: c.get('actor'), id, input }), 200);
        }
    );
    router.openapi(
        adminRoute({
            ...step,
            path: '/admin/orders/{id}/notes',
            summary: 'Agregar una nota',
            request: { params, body: jsonBody({ schema: orderNoteInsertSchema }) },
            response: orderAdminDetailSchema
        }),
        async (c) => {
            const { id } = c.req.valid('param');
            const { note } = c.req.valid('json');
            return c.json(await addNote({ db, actor: c.get('actor'), id, note }), 200);
        }
    );
    return router;
}
