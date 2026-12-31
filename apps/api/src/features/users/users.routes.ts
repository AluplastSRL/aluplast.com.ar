import {
    currentUserResponseSchema,
    ROLE_PERMISSIONS,
    userIdParamsSchema,
    userInviteResponseSchema,
    userInviteSchema,
    userListQuerySchema,
    userListResponseSchema,
    userPasswordLinkResponseSchema,
    userRoleUpdateSchema,
    userSchema
} from '@repo/schemas';
import type { AppServices } from '../../core/context.ts';
import { adminRoute, createRouter, jsonBody } from '../../core/router.ts';
import {
    changeRole,
    createRecoveryLink,
    inviteUser,
    listUsers,
    renewInvitation,
    setUserAccess
} from './users.service.ts';

const tag = 'Usuarios';
const permission = 'users:manage';
const params = userIdParamsSchema;

/** Session of the current user and administration of the panel users. */
export function createUserRoutes({ services }: { readonly services: AppServices }) {
    const { db } = services;
    const router = createRouter();

    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/me',
            tag,
            permission: null,
            summary: 'Usuario actual y sus permisos',
            response: currentUserResponseSchema
        }),
        (c) => {
            const actor = c.get('actor');
            return c.json({ ...actor, permissions: [...ROLE_PERMISSIONS[actor.role]] }, 200);
        }
    );

    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/users',
            tag,
            permission,
            summary: 'Listado de usuarios',
            request: { query: userListQuerySchema },
            response: userListResponseSchema
        }),
        async (c) => c.json(await listUsers({ db, query: c.req.valid('query') }), 200)
    );

    router.openapi(
        adminRoute({
            method: 'post',
            path: '/admin/users',
            tag,
            permission,
            summary: 'Invitar a un usuario. El enlace se devuelve una sola vez',
            request: { body: jsonBody({ schema: userInviteSchema }) },
            response: userInviteResponseSchema
        }),
        async (c) =>
            c.json(
                await inviteUser({
                    services,
                    actorId: c.get('actor').id,
                    input: c.req.valid('json')
                }),
                200
            )
    );

    router.openapi(
        adminRoute({
            method: 'post',
            path: '/admin/users/{id}/invitation',
            tag,
            permission,
            summary: 'Generar otro enlace de invitación',
            request: { params },
            response: userInviteResponseSchema
        }),
        async (c) =>
            c.json(
                await renewInvitation({
                    services,
                    actorId: c.get('actor').id,
                    id: c.req.valid('param').id
                }),
                200
            )
    );

    router.openapi(
        adminRoute({
            method: 'post',
            path: '/admin/users/{id}/password-link',
            tag,
            permission,
            summary: 'Generar un enlace para quien olvidó su contraseña',
            request: { params },
            response: userPasswordLinkResponseSchema
        }),
        async (c) =>
            c.json(
                await createRecoveryLink({
                    services,
                    actorId: c.get('actor').id,
                    id: c.req.valid('param').id
                }),
                200
            )
    );

    router.openapi(
        adminRoute({
            method: 'patch',
            path: '/admin/users/{id}/role',
            tag,
            permission,
            summary: 'Cambiar el rol',
            request: { params, body: jsonBody({ schema: userRoleUpdateSchema }) },
            response: userSchema
        }),
        async (c) =>
            c.json(
                await changeRole({
                    db,
                    actorId: c.get('actor').id,
                    id: c.req.valid('param').id,
                    role: c.req.valid('json').role
                }),
                200
            )
    );

    for (const action of ['enable', 'disable'] as const) {
        router.openapi(
            adminRoute({
                method: 'post',
                path: `/admin/users/{id}/${action}`,
                tag,
                permission,
                summary: action === 'enable' ? 'Activar' : 'Desactivar y cerrar sus sesiones',
                request: { params },
                response: userSchema
            }),
            async (c) =>
                c.json(
                    await setUserAccess({
                        db,
                        actorId: c.get('actor').id,
                        id: c.req.valid('param').id,
                        enabled: action === 'enable'
                    }),
                    200
                )
        );
    }

    return router;
}
