import {
    redirectAdminResponseSchema,
    redirectIdParamsSchema,
    redirectInsertSchema,
    redirectListQuerySchema,
    redirectListResponseSchema,
    redirectUpdateSchema
} from '@repo/schemas';
import type { AppServices } from '../../core/context.ts';
import { registerEdit } from '../../core/edit-routes.ts';
import { adminRoute, createRouter, jsonBody } from '../../core/router.ts';
import {
    createRedirect,
    deleteRedirect,
    listRedirects,
    updateRedirect
} from './redirects.service.ts';

const tag = 'Redirecciones';

/** Panel routes of the permanent redirects. */
export function createRedirectRoutes({ services: { db } }: { readonly services: AppServices }) {
    const router = createRouter();
    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/redirects',
            tag,
            permission: 'redirects:read',
            summary: 'Listado',
            request: { query: redirectListQuerySchema },
            response: redirectListResponseSchema
        }),
        async (c) => c.json(await listRedirects({ db, query: c.req.valid('query') }), 200)
    );
    router.openapi(
        adminRoute({
            method: 'post',
            path: '/admin/redirects',
            tag,
            permission: 'redirects:write',
            summary: 'Crear. Una URL duplicada se revisa antes en Search Console',
            request: { body: jsonBody({ schema: redirectInsertSchema }) },
            response: redirectAdminResponseSchema
        }),
        async (c) => {
            const input = c.req.valid('json');
            return c.json(await createRedirect({ db, actorId: c.get('actor').id, input }), 200);
        }
    );
    const common = {
        router,
        tag,
        path: '/admin/redirects/{id}',
        permission: 'redirects:write',
        params: redirectIdParamsSchema,
        response: redirectAdminResponseSchema
    } as const;
    registerEdit({
        ...common,
        method: 'patch',
        summary: 'Editar',
        body: redirectUpdateSchema,
        run: ({ actorId, params, body }) => updateRedirect({ db, actorId, ...params, input: body })
    });
    registerEdit({
        ...common,
        method: 'delete',
        summary: 'Borrar definitivamente',
        run: ({ actorId, params }) => deleteRedirect({ db, actorId, ...params })
    });
    return router;
}
