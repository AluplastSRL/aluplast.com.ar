import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

/** Applies the pending migrations. It uses its own connection and closes it. */
export async function migrateDatabase({
    connectionString
}: {
    readonly connectionString: string;
}): Promise<void> {
    const client = postgres(connectionString, { max: 1, onnotice: () => undefined });
    try {
        await migrate(drizzle(client), {
            migrationsFolder: fileURLToPath(new URL('../migrations', import.meta.url))
        });
    } finally {
        await client.end({ timeout: 1 });
    }
}
