import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { createDbClient, type DbClient } from './client.ts';
import { parseLocalConnection } from './local-database.ts';
import { migrateDatabase } from './migrate.ts';

const LOCAL_URL = 'postgres://aluplast:aluplast@127.0.0.1:5440/aluplast';

export interface TestDatabase extends DbClient {
    readonly connectionString: string;
    /** Closes the client and drops the database. */
    readonly drop: () => Promise<void>;
}

/**
 * Creates an empty database with every migration applied, only for one test file. The
 * development database is used to create it and is never modified. Only local servers are
 * accepted.
 */
export async function createTestDatabase(): Promise<TestDatabase> {
    const serverUrl = process.env.DATABASE_URL ?? LOCAL_URL;
    const name = `aluplast_test_${randomUUID().replaceAll('-', '')}`;
    const url = parseLocalConnection({ connectionString: serverUrl });
    url.pathname = `/${name}`;

    const run = async (statement: string): Promise<void> => {
        const server = postgres(serverUrl, { max: 1, onnotice: () => undefined });
        try {
            await server.unsafe(statement);
        } finally {
            await server.end({ timeout: 1 });
        }
    };

    await run(`create database ${name}`);
    const connectionString = url.toString();
    const remove = () => run(`drop database if exists ${name} with (force)`);
    try {
        await migrateDatabase({ connectionString });
    } catch (error) {
        await remove();
        throw error;
    }
    const client = createDbClient({ connectionString });
    return {
        ...client,
        connectionString,
        drop: async () => {
            await client.close();
            await remove();
        }
    };
}
