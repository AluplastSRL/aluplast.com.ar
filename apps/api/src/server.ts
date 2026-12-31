import { serve } from '@hono/node-server';
import { apiEnvSchema, parseEnv } from '@repo/config';
import { createDbClient } from '@repo/db';
import { createLogger } from '@repo/logger';
import { createApp } from './app.ts';
import { createAuth } from './auth/auth.ts';
import { createApiConfig } from './core/config.ts';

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

/** Closes the HTTP server and the database pool before exiting. */
async function shutdown(): Promise<void> {
    server.close();
    await database.close();
    process.exit(0);
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
