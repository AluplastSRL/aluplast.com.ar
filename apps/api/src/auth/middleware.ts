import { type Permission, roleHasPermission, userRoleSchema } from '@repo/schemas';
import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from '../core/context.ts';
import { ApiError } from '../core/errors.ts';
import type { Auth } from './auth.ts';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Requires a valid session of an enabled user. It is mounted over every `/admin` path,
 * so a route that forgets its permission still rejects visitors.
 */
export function requireSession({ auth }: { readonly auth: Auth }): MiddlewareHandler<AppEnv> {
    return async (c, next) => {
        const session = await auth.api.getSession({ headers: c.req.raw.headers });
        if (session === null || session.user.disabledAt) {
            throw new ApiError({ code: 'unauthenticated', message: 'Sign in is required' });
        }
        const { id, name, email, role } = session.user;
        c.set('actor', { id, name, email, role: userRoleSchema.parse(role) });
        // Panel data is private: no shared or browser cache may keep it.
        c.header('Cache-Control', 'no-store');
        await next();
    };
}

/** Rejects changes started by a page of another origin, besides the SameSite cookie. */
export function requireTrustedOrigin({
    origins
}: {
    readonly origins: readonly string[];
}): MiddlewareHandler<AppEnv> {
    return async (c, next) => {
        const origin = c.req.header('origin');
        if (!SAFE_METHODS.has(c.req.method) && origin !== undefined && !origins.includes(origin)) {
            throw new ApiError({ code: 'forbidden', message: 'Origin not allowed' });
        }
        await next();
    };
}

/** Checks the permission of the signed-in user. `null` only requires the session. */
export function requirePermission({
    permission
}: {
    readonly permission: Permission | null;
}): MiddlewareHandler<AppEnv> {
    return async (c, next) => {
        const actor = c.get('actor');
        if (actor === undefined) {
            throw new ApiError({ code: 'unauthenticated', message: 'Sign in is required' });
        }
        if (permission !== null && !roleHasPermission({ role: actor.role, permission })) {
            throw new ApiError({ code: 'forbidden', message: 'Permission denied' });
        }
        await next();
    };
}
