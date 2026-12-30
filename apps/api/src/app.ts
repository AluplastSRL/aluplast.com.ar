import type { Logger } from '@repo/logger';
import { Hono } from 'hono';

/** Builds the HTTP application. Dependencies are injected to keep it testable. */
export function createApp({
    checkDatabase,
    logger
}: {
    readonly checkDatabase: () => Promise<void>;
    readonly logger: Logger;
}): Hono {
    const app = new Hono();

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

    return app;
}
