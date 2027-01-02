import { bodyLimit } from 'hono/body-limit';
import { compress } from 'hono/compress';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { createAuthRoutes } from './auth/auth.routes.ts';
import { AUTH_PATH } from './auth/auth.ts';
import { requireSession, requireTrustedOrigin } from './auth/middleware.ts';
import { resolveClientIp } from './core/client-ip.ts';
import type { AppEnv, AppServices } from './core/context.ts';
import { ApiError, describeError, fromDatabaseError, notFound } from './core/errors.ts';
import { rateLimit } from './core/rate-limit.ts';
import { createRouter } from './core/router.ts';
import { createSiteKeyCheck } from './core/site-key.ts';
import { createAuditRoutes } from './features/audit/audit.routes.ts';
import { createCatalogRoutes } from './features/catalog/catalog.routes.ts';
import { createPublicCatalogRoutes } from './features/catalog/public-catalog.routes.ts';
import { createContentRoutes } from './features/content/content.routes.ts';
import { createPublicContentRoutes } from './features/content/public-content.routes.ts';
import { createEmailRoutes } from './features/emails/emails.routes.ts';
import { createInquiryRoutes } from './features/inquiries/inquiries.routes.ts';
import { createLocalMediaRoutes, createMediaRoutes } from './features/media/media.routes.ts';
import { createLocalStorage, createUnavailableStorage } from './features/media/storage.ts';
import { createOrderRoutes } from './features/orders/orders.routes.ts';
import { createPreviewRoutes } from './features/previews/previews.routes.ts';
import { createProductRoutes } from './features/products/products.routes.ts';
import { createRedirectRoutes } from './features/redirects/redirects.routes.ts';
import { createUserRoutes } from './features/users/users.routes.ts';

export const API_PATH = '/api/v1';

const JSON_LIMIT = 1024 * 1024;

/** Far above normal use of the panel: it only stops floods. */
const REQUESTS_PER_MINUTE = 1200;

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
        logger.error({
            message: 'Unexpected error',
            context: { requestId: c.get('requestId'), ...describeError({ error }) }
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
    app.use('/api/*', async (c, next) => {
        // The sites show these files from another origin; everything else stays closed.
        const isFile = c.req.path.startsWith(`${API_PATH}/local-media/`);
        const policy = isFile ? 'cross-origin' : 'same-origin';
        return secureHeaders({ crossOriginResourcePolicy: policy })(c, next);
    });
    const adminCors = cors({ origin: config.adminUrl, credentials: true });
    app.use(`${AUTH_PATH}/*`, adminCors);
    app.use(`${API_PATH}/*`, async (c, next) => {
        const isPanel = ['/admin/', '/local-uploads/'].some((path) =>
            c.req.path.startsWith(`${API_PATH}${path}`)
        );
        if (isPanel) return adminCors(c, next);
        return cors({ origin: Object.values(config.siteUrls) })(c, next);
    });
    // After the origin headers, so the panel can read the answer and explain it.
    // Behind a proxy that does not say who visits, everybody would share one limit and a
    // single visitor could close the API to the rest.
    if (!config.isProduction || config.clientIpHeader !== null) {
        const isSiteRequest = createSiteKeyCheck({ siteKey: config.siteKey, logger });
        const limit = rateLimit({ limit: REQUESTS_PER_MINUTE, windowMs: 60_000 });
        app.use('/api/*', async (c, next) => {
            const isSite = c.req.path.startsWith(`${API_PATH}/sites/`) && isSiteRequest({ c });
            return isSite ? next() : limit(c, next);
        });
    }
    app.use(`${API_PATH}/*`, compress());
    const jsonLimit = bodyLimit({
        maxSize: JSON_LIMIT,
        onError: () => {
            throw new ApiError({ code: 'payload_too_large', message: 'The body is too large' });
        }
    });
    app.use('/api/*', async (c, next) => {
        // Files are limited while they are received, by the size of their signed address.
        const isUpload = c.req.path.startsWith(`${API_PATH}/local-uploads/`);
        return isUpload ? next() : jsonLimit(c, next);
    });
    app.route('/', createAuthRoutes({ services }));
    app.use(
        `${API_PATH}/admin/*`,
        requireTrustedOrigin({ origins: [config.adminUrl] }),
        requireSession({ auth })
    );
    const storage = config.isProduction
        ? createUnavailableStorage()
        : createLocalStorage({ config });
    for (const router of [
        createUserRoutes({ services }),
        createCatalogRoutes({ services }),
        createProductRoutes({ services }),
        createMediaRoutes({ services, storage }),
        createContentRoutes({ services }),
        createRedirectRoutes({ services }),
        createOrderRoutes({ services }),
        createInquiryRoutes({ services }),
        createEmailRoutes({ services }),
        createAuditRoutes({ services }),
        createPreviewRoutes({ services }),
        createPublicCatalogRoutes({ services }),
        createPublicContentRoutes({ services }),
        ...(config.isProduction ? [] : [createLocalMediaRoutes({ services })])
    ]) {
        app.route(API_PATH, router);
    }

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
