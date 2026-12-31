import { describe, expect, it } from 'vitest';
import { createDbClient } from '../src/index.ts';
import { parseLocalConnection } from '../src/local-database.ts';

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

describe('parseLocalConnection', () => {
    it('accepts a local address', () => {
        const connectionString = 'postgres://user:pass@localhost:5440/aluplast';

        expect(parseLocalConnection({ connectionString }).pathname).toBe('/aluplast');
    });

    it.each([
        'postgres://db.example.com/aluplast',
        'postgres://user:pass@localhost/aluplast?host=db.example.com',
        'postgres://user:pass@localhost/aluplast?database=other'
    ])('rejects %s', (connectionString) => {
        expect(() => parseLocalConnection({ connectionString })).toThrow('Refused');
    });
});
