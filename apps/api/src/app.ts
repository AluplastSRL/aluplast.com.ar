import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { createAuthRoutes } from './auth/auth.routes.ts';
import { AUTH_PATH } from './auth/auth.ts';
import { requireSession, requireTrustedOrigin } from './auth/middleware.ts';
import { resolveClientIp } from './core/client-ip.ts';
import type { AppEnv, AppServices } from './core/context.ts';
import { ApiError, fromDatabaseError, notFound } from './core/errors.ts';
import { createRouter } from './core/router.ts';
import { createUserRoutes } from './features/users/users.routes.ts';

export const API_PATH = '/api/v1';

const JSON_LIMIT = 1024 * 1024;

/** Builds the HTTP application. Dependencies are injected to keep it testable. */
export function createApp({
    checkDatabase,
    services
}: {
    readonly checkDatabase: () => Promise<void>;
    readonly services: AppServices;
}) {
    const { auth, config, logger } = services;
    const app = createRouter();

    app.onError((error, c) => {
        const known =
            error instanceof ApiError
                ? error
                : 'status' in error && error.status === 400
                  ? new ApiError({ code: 'validation_failed', message: 'Malformed request' })
                  : fromDatabaseError({ error });
        if (known !== null) return c.json(known.toResponse(), known.status);
        // Only the type is logged: messages of the database can contain personal data.
        logger.error({
            message: 'Unexpected error',
            context: { requestId: c.get('requestId'), error: error.name }
        });
        const internal = new ApiError({ code: 'internal', message: 'Unexpected error' });
        return c.json(internal.toResponse(), internal.status);
    });
    app.notFound((c) => c.json(notFound().toResponse(), 404));

    app.get('/health', (c) => c.json({ status: 'ok' }));
    app.get('/ready', async (c) => {
        try {
            await checkDatabase();
            return c.json({ status: 'ready' });
        } catch (error) {
            logger.warn({
                message: 'Readiness check failed',
                context: { error: error instanceof Error ? error.name : 'unknown' }
            });
            return c.json({ status: 'unavailable' }, 503);
        }
    });

    app.use('/api/*', async (c, next) => {
        const requestId = crypto.randomUUID();
        c.set('requestId', requestId);
        c.set('clientIp', resolveClientIp({ c, header: config.clientIpHeader }));
        await next();
        c.header('X-Request-Id', requestId);
    });
    app.use('/api/*', secureHeaders());
    const adminCors = cors({ origin: config.adminUrl, credentials: true });
    app.use(`${AUTH_PATH}/*`, adminCors);
    app.use(`${API_PATH}/*`, async (c, next) => {
        if (c.req.path.startsWith(`${API_PATH}/admin/`)) return adminCors(c, next);
        return cors({ origin: Object.values(config.siteUrls) })(c, next);
    });
    app.use(
        '/api/*',
        bodyLimit({
            maxSize: JSON_LIMIT,
            onError: () => {
                throw new ApiError({ code: 'payload_too_large', message: 'The body is too large' });
            }
        })
    );

    app.route('/', createAuthRoutes({ services }));
    app.use(
        `${API_PATH}/admin/*`,
        requireTrustedOrigin({ origins: [config.adminUrl] }),
        requireSession({ auth })
    );
    app.route(API_PATH, createUserRoutes({ services }));

    app.openAPIRegistry.registerComponent('securitySchemes', 'session', {
        type: 'apiKey',
        in: 'cookie',
        name: 'aluplast.session_token'
    });
    if (!config.isProduction) {
        app.doc31(`${API_PATH}/openapi.json`, {
            openapi: '3.1.0',
            info: { title: 'API de Aluplast', version: '1' }
        });
    }
    return app;
}

export type App = ReturnType<typeof createApp>;
export type { AppEnv };
