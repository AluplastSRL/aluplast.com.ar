import type { z } from '@hono/zod-openapi';
import { idParamsSchema, type Permission, reorderSchema } from '@repo/schemas';
import { z as zod } from 'zod';
import type { ContentQuery, ContentRow, createContentService } from './content-service.ts';
import type { AppServices } from './context.ts';
import { type AppRouter, adminRoute, jsonBody } from './router.ts';

/** Confirmation of an action that returns no entity. */
export const doneSchema = zod.object({ done: zod.literal(true) }).meta({ id: 'Done' });

/** Permissions of one kind of content. */
export interface ContentPermissions {
    readonly read: Permission;
    readonly write: Permission;
    readonly restore: Permission;
}

export const CATALOG_PERMISSIONS: ContentPermissions = {
    read: 'catalog:read',
    write: 'catalog:write',
    restore: 'catalog:restore'
};

export const CONTENT_PERMISSIONS: ContentPermissions = {
    read: 'content:read',
    write: 'content:write',
    restore: 'content:restore'
};

type Values = Readonly<Record<string, unknown>>;

/**
 * Registers the common panel routes of one kind of content: list, detail, create,
 * update, publish, archive, trash, restore, purge and, if it has a manual order, reorder.
 *
 * The schemas are erased to `ZodType` here, so the validated values are narrowed once in
 * this file. Every value still goes through its schema before reaching the service.
 */
export function registerContentRoutes<TRow extends ContentRow, TQuery extends ContentQuery>({
    router,
    services: { db },
    path,
    tag,
    permissions,
    service,
    schemas,
    hasOrder,
    present
}: {
    readonly router: AppRouter;
    readonly services: AppServices;
    readonly path: string;
    readonly tag: string;
    readonly permissions: ContentPermissions;
    readonly service: ReturnType<typeof createContentService<TRow, TQuery>>;
    readonly schemas: {
        readonly insert: z.ZodType;
        /** Without it, the content is shown as it arrived and nobody edits it. */
        readonly update?: z.ZodType;
        readonly query: z.ZodObject;
        readonly item: z.ZodType;
        readonly list: z.ZodType;
        /** Shape of the detail when it has more data than the list. */
        readonly detail?: z.ZodType;
    };
    readonly hasOrder: boolean;
    /** Completes the detail. Without it, the detail is the row. */
    readonly present?: (row: TRow) => Promise<unknown>;
}): void {
    const { read, write, restore } = permissions;
    const params = idParamsSchema;
    const collection = `/admin/${path}`;
    const detail = schemas.detail ?? schemas.item;
    const show = async (row: TRow) => ((await present?.(row)) ?? row) as object;

    router.openapi(
        adminRoute({
            method: 'get',
            path: collection,
            tag,
            permission: read,
            summary: 'Listado. Con `deleted=true`, la papelera',
            request: { query: schemas.query },
            response: schemas.list
        }),
        async (c) => c.json(await service.list({ db, query: c.req.valid('query') as TQuery }), 200)
    );
    router.openapi(
        adminRoute({
            method: 'post',
            path: collection,
            tag,
            permission: write,
            summary: 'Crear como borrador',
            request: { body: jsonBody({ schema: schemas.insert }) },
            response: detail
        }),
        async (c) => {
            const values = c.req.valid('json') as Values;
            const row = await service.create({ db, actorId: c.get('actor').id, values });
            return c.json(await show(row), 200);
        }
    );
    if (hasOrder) {
        router.openapi(
            adminRoute({
                method: 'post',
                path: `${collection}/reorder`,
                tag,
                permission: write,
                summary: 'Guardar el orden',
                request: { body: jsonBody({ schema: reorderSchema }) },
                response: doneSchema
            }),
            async (c) => {
                const { ids } = c.req.valid('json');
                await service.reorder({ db, actorId: c.get('actor').id, ids });
                return c.json({ done: true as const }, 200);
            }
        );
    }
    router.openapi(
        adminRoute({
            method: 'get',
            path: `${collection}/{id}`,
            tag,
            permission: read,
            summary: 'Detalle, también si está en la papelera',
            request: { params },
            response: detail
        }),
        async (c) => {
            const row = await service.get({ db, id: c.req.valid('param').id });
            return c.json(await show(row), 200);
        }
    );
    const { update } = schemas;
    if (update !== undefined)
        router.openapi(
            adminRoute({
                method: 'patch',
                path: `${collection}/{id}`,
                tag,
                permission: write,
                summary: 'Editar. Si está publicado, el cambio es inmediato',
                request: { params, body: jsonBody({ schema: update }) },
                response: detail
            }),
            async (c) => {
                const row = await service.update({
                    db,
                    actorId: c.get('actor').id,
                    id: c.req.valid('param').id,
                    values: c.req.valid('json') as Values
                });
                return c.json(await show(row), 200);
            }
        );

    const actions = [
        {
            name: 'publish',
            summary: 'Publicar',
            permission: write,
            run: (change: Change) => service.setStatus({ ...change, status: 'published' })
        },
        {
            name: 'archive',
            summary: 'Archivar: deja de verse en el sitio',
            permission: write,
            run: (change: Change) => service.setStatus({ ...change, status: 'archived' })
        },
        {
            name: 'restore',
            summary: 'Sacar de la papelera. Queda oculto',
            permission: restore,
            run: service.restore
        }
    ];
    for (const { name, summary, permission, run } of actions) {
        router.openapi(
            adminRoute({
                method: 'post',
                path: `${collection}/{id}/${name}`,
                tag,
                permission,
                summary,
                request: { params },
                response: detail
            }),
            async (c) => {
                const row = await run({
                    db,
                    actorId: c.get('actor').id,
                    id: c.req.valid('param').id
                });
                return c.json(await show(row), 200);
            }
        );
    }

    const removals = [
        {
            method: 'delete' as const,
            path: `${collection}/{id}`,
            summary: 'Enviar a la papelera',
            permission: write,
            run: service.moveToTrash
        },
        {
            method: 'post' as const,
            path: `${collection}/{id}/purge`,
            summary: 'Borrar definitivamente. Solo desde la papelera',
            permission: restore,
            run: service.purge
        }
    ];
    for (const { run, ...route } of removals) {
        router.openapi(
            adminRoute({ ...route, tag, request: { params }, response: doneSchema }),
            async (c) => {
                await run({ db, actorId: c.get('actor').id, id: c.req.valid('param').id });
                return c.json({ done: true as const }, 200);
            }
        );
    }
}

type Change = Parameters<
    ReturnType<typeof createContentService<ContentRow, ContentQuery>>['restore']
>[0];
