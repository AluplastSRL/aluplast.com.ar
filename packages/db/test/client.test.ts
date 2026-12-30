import { describe, expect, it } from 'vitest';
import { createDbClient } from '../src/index.ts';

describe('createDbClient', () => {
    it('rejects the ping when nothing listens on the port', async () => {
        const client = createDbClient({
            connectionString: 'postgres://user:pass@127.0.0.1:1/none',
            timeoutMs: 1000
        });

        await expect(client.ping()).rejects.toThrow();

        await client.close();
    });
});
