import { sql } from 'drizzle-orm';
import type { PgDatabase } from 'drizzle-orm/pg-core';
import { drizzle, type PostgresJsQueryResultHKT } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

/** Database or open transaction: services accept both. */
export type Database = PgDatabase<PostgresJsQueryResultHKT>;

export interface DbClient {
    readonly db: Database;
    /** Resolves when the database answers; rejects on error or timeout. */
    readonly ping: () => Promise<void>;
    readonly close: () => Promise<void>;
}

/** Creates a lazy PostgreSQL client. Column names are converted to snake_case. */
export function createDbClient({
    connectionString,
    timeoutMs = 3000,
    maxConnections = 10
}: {
    readonly connectionString: string;
    readonly timeoutMs?: number;
    readonly maxConnections?: number;
}): DbClient {
    const client = postgres(connectionString, {
        max: maxConnections,
        connect_timeout: Math.ceil(timeoutMs / 1000),
        onnotice: () => undefined
    });
    const db = drizzle(client, { casing: 'snake_case' });

    const ping = async (): Promise<void> => {
        let timer: NodeJS.Timeout | undefined;
        const timeout = new Promise<never>((_resolve, reject) => {
            timer = setTimeout(() => reject(new Error('Database ping timed out')), timeoutMs);
        });
        try {
            await Promise.race([db.execute(sql`select 1`), timeout]);
        } finally {
            clearTimeout(timer);
        }
    };

    return { db, ping, close: async () => client.end({ timeout: 1 }) };
}
