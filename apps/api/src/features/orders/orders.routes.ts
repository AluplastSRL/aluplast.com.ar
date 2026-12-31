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
    adminFileRoute,
    adminRoute,
    createRouter,
    jsonBody,
    publicRoute
} from '../../core/router.ts';
import { readExport, toCsv } from './export-orders.ts';
import { toPdf } from './export-orders-pdf.ts';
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
const attachment = (extension: string): string =>
    `attachment; filename="pedidos-${new Date().toISOString().slice(0, 10)}.${extension}"`;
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

    // An export reads thousands of rows and draws a document.
    const exportLimit = rateLimit({ limit: 10, windowMs: 60_000, by: 'user' });
    router.use('/admin/orders/export', exportLimit);
    router.use('/admin/orders/export-pdf', exportLimit);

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
    const download = {
        tag,
        permission: 'orders:export',
        query: orderExportQuerySchema
    } as const;
    router.openapi(
        adminFileRoute({
            ...download,
            path: '/admin/orders/export',
            summary: 'Exportar en CSV con los filtros del listado',
            type: 'text/csv'
        }),
        async (c) => {
            const [actorId, query] = [c.get('actor').id, c.req.valid('query')];
            const found = await readExport({ db, actorId, query, format: 'csv' });
            return c.body(toCsv({ orders: found }), 200, {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': attachment('csv')
            });
        }
    );
    router.openapi(
        adminFileRoute({
            ...download,
            path: '/admin/orders/export-pdf',
            summary: 'Exportar en PDF con los filtros del listado',
            type: 'application/pdf'
        }),
        async (c) => {
            const [actorId, query] = [c.get('actor').id, c.req.valid('query')];
            const found = await readExport({ db, actorId, query, format: 'pdf' });
            return c.body(await toPdf({ orders: found }), 200, {
                'Content-Type': 'application/pdf',
                'Content-Disposition': attachment('pdf')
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
            const input = c.req.valid('json');
            return c.json(await assignOrder({ db, actor: c.get('actor'), id, input }), 200);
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
