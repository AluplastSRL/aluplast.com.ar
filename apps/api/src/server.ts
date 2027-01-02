import { serve } from '@hono/node-server';
import { apiEnvSchema, parseEnv } from '@repo/config';
import { createDbClient } from '@repo/db';
import { createLogger } from '@repo/logger';
import { createApp } from './app.ts';
import { createAuth } from './auth/auth.ts';
import { deleteExpiredAccess } from './auth/cleanup.ts';
import { createApiConfig } from './core/config.ts';
import { startPeriodicTask } from './core/periodic-task.ts';
import { createSilentSender, startEmailWorker } from './features/emails/email-worker.ts';

const env = parseEnv({ schema: apiEnvSchema, source: process.env });
const config = createApiConfig({ env });
const logger = createLogger({ level: env.LOG_LEVEL });
const database = createDbClient({ connectionString: env.DATABASE_URL });
const { db } = database;
const auth = createAuth({ db, config, logger });
const app = createApp({
    checkDatabase: database.ping,
    services: { db, auth, config, logger }
});

const server = serve({ fetch: app.fetch, hostname: env.HOST, port: env.PORT }, ({ port }) => {
    logger.info({ message: 'API listening', context: { port } });
});

if (config.isProduction && config.clientIpHeader === null) {
    logger.warn({
        message: 'CLIENT_IP_HEADER is not set: no general limit, and visitors share the other ones'
    });
}

if (config.isProduction && config.siteKey === null) {
    logger.warn({ message: 'SITE_KEY is not set: all the visits of a site share one limit' });
}

// In production the emails stay pending until the provider is connected: none is lost.
const worker = config.isProduction
    ? null
    : startEmailWorker({ db, logger, sender: createSilentSender({ logger }) });

const cleanup = startPeriodicTask({
    name: 'Access cleanup',
    run: () => deleteExpiredAccess({ db }),
    logger,
    everyMs: 60 * 60_000
});

/** Closes the HTTP server and the database pool before exiting. */
async function shutdown(): Promise<void> {
    server.close();
    await Promise.all([worker?.stop(), cleanup.stop()]);
    await database.close();
    process.exit(0);
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
