import {
    attributeAdminResponseSchema,
    attributeIdParamsSchema,
    attributeInsertSchema,
    attributeListResponseSchema,
    attributeOptionInsertSchema,
    attributeOptionParamsSchema,
    attributeOptionUpdateSchema,
    attributeUpdateSchema,
    categoryAdminResponseSchema,
    categoryAttributesReplaceSchema,
    categoryIdParamsSchema,
    categoryInsertSchema,
    categoryListQuerySchema,
    categoryListResponseSchema,
    categoryUpdateSchema,
    finishAdminResponseSchema,
    finishInsertSchema,
    finishListQuerySchema,
    finishListResponseSchema,
    finishUpdateSchema,
    lineAdminResponseSchema,
    lineInsertSchema,
    lineListQuerySchema,
    lineListResponseSchema,
    lineUpdateSchema,
    reorderSchema
} from '@repo/schemas';
import {
    CATALOG_PERMISSIONS,
    doneSchema,
    registerContentRoutes
} from '../../core/content-routes.ts';
import type { AppServices } from '../../core/context.ts';
import { registerEdit } from '../../core/edit-routes.ts';
import { adminRoute, createRouter, jsonBody } from '../../core/router.ts';
import {
    addOption,
    createAttribute,
    deleteAttribute,
    deleteOption,
    getAttribute,
    getCategoryAttributes,
    listAttributes,
    reorderAttributes,
    reorderOptions,
    replaceCategoryAttributes,
    updateAttribute,
    updateOption
} from './attributes.service.ts';
import { categoryService, finishService, lineService } from './catalog-content.ts';

/** Panel routes of categories, lines, finishes and attributes. */
export function createCatalogRoutes({ services }: { readonly services: AppServices }) {
    const { db } = services;
    const router = createRouter();
    const common = { router, services, permissions: CATALOG_PERMISSIONS, hasOrder: true };

    registerContentRoutes({
        ...common,
        path: 'categories',
        tag: 'Categorías',
        service: categoryService,
        schemas: {
            insert: categoryInsertSchema,
            update: categoryUpdateSchema,
            query: categoryListQuerySchema,
            item: categoryAdminResponseSchema,
            list: categoryListResponseSchema
        }
    });
    registerContentRoutes({
        ...common,
        path: 'lines',
        tag: 'Líneas',
        service: lineService,
        schemas: {
            insert: lineInsertSchema,
            update: lineUpdateSchema,
            query: lineListQuerySchema,
            item: lineAdminResponseSchema,
            list: lineListResponseSchema
        }
    });
    registerContentRoutes({
        ...common,
        path: 'finishes',
        tag: 'Terminaciones',
        service: finishService,
        schemas: {
            insert: finishInsertSchema,
            update: finishUpdateSchema,
            query: finishListQuerySchema,
            item: finishAdminResponseSchema,
            list: finishListResponseSchema
        }
    });

    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/categories/{id}/attributes',
            tag: 'Categorías',
            permission: 'catalog:read',
            summary: 'Filtros que ofrece la categoría',
            request: { params: categoryIdParamsSchema },
            response: categoryAttributesReplaceSchema
        }),
        async (c) => c.json(await getCategoryAttributes({ db, id: c.req.valid('param').id }), 200)
    );
    registerEdit({
        router,
        method: 'put',
        path: '/admin/categories/{id}/attributes',
        tag: 'Categorías',
        permission: 'catalog:write',
        summary: 'Reemplazar los filtros de la categoría',
        params: categoryIdParamsSchema,
        body: categoryAttributesReplaceSchema,
        response: categoryAttributesReplaceSchema,
        run: ({ actorId, params, body }) =>
            replaceCategoryAttributes({ db, actorId, ...params, ...body })
    });

    const tag = 'Atributos';
    const write = { router, tag, response: attributeAdminResponseSchema } as const;
    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/attributes',
            tag,
            permission: 'catalog:read',
            summary: 'Listado completo con sus opciones',
            response: attributeListResponseSchema
        }),
        async (c) => c.json({ items: await listAttributes({ db }) }, 200)
    );
    router.openapi(
        adminRoute({
            method: 'post',
            path: '/admin/attributes',
            tag,
            permission: 'catalog:write',
            summary: 'Crear',
            request: { body: jsonBody({ schema: attributeInsertSchema }) },
            response: attributeAdminResponseSchema
        }),
        async (c) => {
            const input = c.req.valid('json');
            return c.json(await createAttribute({ db, actorId: c.get('actor').id, input }), 200);
        }
    );
    router.openapi(
        adminRoute({
            method: 'post',
            path: '/admin/attributes/reorder',
            tag,
            permission: 'catalog:write',
            summary: 'Guardar el orden. Lleva todos los atributos',
            request: { body: jsonBody({ schema: reorderSchema }) },
            response: doneSchema
        }),
        async (c) => {
            const { ids } = c.req.valid('json');
            await reorderAttributes({ db, actorId: c.get('actor').id, ids });
            return c.json({ done: true as const }, 200);
        }
    );
    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/attributes/{id}',
            tag,
            permission: 'catalog:read',
            summary: 'Detalle',
            request: { params: attributeIdParamsSchema },
            response: attributeAdminResponseSchema
        }),
        async (c) => c.json(await getAttribute({ db, id: c.req.valid('param').id }), 200)
    );
    registerEdit({
        ...write,
        method: 'patch',
        path: '/admin/attributes/{id}',
        permission: 'catalog:write',
        summary: 'Editar',
        params: attributeIdParamsSchema,
        body: attributeUpdateSchema,
        run: ({ actorId, params, body }) => updateAttribute({ db, actorId, ...params, input: body })
    });
    registerEdit({
        ...write,
        method: 'delete',
        path: '/admin/attributes/{id}',
        permission: 'catalog:restore',
        summary: 'Borrar definitivamente. Se rechaza si un producto lo usa',
        params: attributeIdParamsSchema,
        run: ({ actorId, params }) => deleteAttribute({ db, actorId, ...params })
    });
    registerEdit({
        ...write,
        method: 'post',
        path: '/admin/attributes/{id}/options',
        permission: 'catalog:write',
        summary: 'Agregar una opción',
        params: attributeIdParamsSchema,
        body: attributeOptionInsertSchema,
        run: ({ actorId, params, body }) => addOption({ db, actorId, ...params, input: body })
    });
    registerEdit({
        ...write,
        method: 'post',
        path: '/admin/attributes/{id}/options/reorder',
        permission: 'catalog:write',
        summary: 'Guardar el orden de las opciones. Lleva todas',
        params: attributeIdParamsSchema,
        body: reorderSchema,
        run: ({ actorId, params, body }) => reorderOptions({ db, actorId, ...params, ...body })
    });
    registerEdit({
        ...write,
        method: 'patch',
        path: '/admin/attributes/{id}/options/{optionId}',
        permission: 'catalog:write',
        summary: 'Editar una opción',
        params: attributeOptionParamsSchema,
        body: attributeOptionUpdateSchema,
        run: ({ actorId, params, body }) => updateOption({ db, actorId, ...params, input: body })
    });
    registerEdit({
        ...write,
        method: 'delete',
        path: '/admin/attributes/{id}/options/{optionId}',
        permission: 'catalog:restore',
        summary: 'Borrar una opción definitivamente. Se rechaza si un producto la usa',
        params: attributeOptionParamsSchema,
        run: ({ actorId, params }) => deleteOption({ db, actorId, ...params })
    });
    return router;
}
