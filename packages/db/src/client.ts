import { sql } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

export interface DbClient {
    readonly db: PostgresJsDatabase;
    /** Resolves when the database answers; rejects on error or timeout. */
    readonly ping: () => Promise<void>;
    readonly close: () => Promise<void>;
}

/** Creates a lazy PostgreSQL client. No business schema is defined yet. */
export function createDbClient({
    connectionString,
    timeoutMs = 3000
}: {
    readonly connectionString: string;
    readonly timeoutMs?: number;
}): DbClient {
    const client = postgres(connectionString, {
        max: 5,
        connect_timeout: Math.ceil(timeoutMs / 1000),
        onnotice: () => undefined
    });
    const db = drizzle(client);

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
