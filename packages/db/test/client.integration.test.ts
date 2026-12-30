import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { createDbClient } from '../src/index.ts';

const connectionString =
    process.env.DATABASE_URL ?? 'postgres://aluplast:aluplast@127.0.0.1:5440/aluplast';

describe('database client (PostgreSQL)', () => {
    const client = createDbClient({ connectionString });

    afterAll(async () => client.close());

    it('answers the readiness ping', async () => {
        await expect(client.ping()).resolves.toBeUndefined();
    });

    it('round-trips data through a temporary table without creating a schema', async () => {
        const rows = await client.db.transaction(async (tx) => {
            await tx.execute(sql`create temporary table probe (value text) on commit drop`);
            await tx.execute(sql`insert into probe (value) values (${'ok'})`);
            return tx.execute<{ value: string }>(sql`select value from probe`);
        });

        expect(rows.map((row) => row.value)).toEqual(['ok']);
    });
});
