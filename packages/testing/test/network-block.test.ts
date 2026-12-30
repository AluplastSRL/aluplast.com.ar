import { once } from 'node:events';
import { createServer } from 'node:http';
import { type AddressInfo, connect } from 'node:net';
import { describe, expect, it } from 'vitest';
import { isLocalHost } from '../src/network-block.ts';

describe('network block', () => {
    it('rejects a fetch to a remote host', async () => {
        const url = 'http://provider.invalid/upload';

        const request = fetch(url);

        await expect(request).rejects.toMatchObject({
            cause: { message: 'Network access blocked in tests: provider.invalid' }
        });
    });

    it('rejects a raw TCP connection to a remote address', () => {
        expect(() => connect(443, '203.0.113.10')).toThrow(/blocked/);
    });

    it('allows requests to a local server', async () => {
        const server = createServer((_request, response) => response.end('ok'));
        server.listen(0, '127.0.0.1');
        await once(server, 'listening');
        const { port } = server.address() as AddressInfo;

        const body = await (await fetch(`http://127.0.0.1:${port}`)).text();

        expect(body).toBe('ok');
        server.close();
    });

    it('classifies hosts', () => {
        expect(isLocalHost({ host: '127.0.0.1' })).toBe(true);
        expect(isLocalHost({ host: '127.evil.example.com' })).toBe(false);
    });
});
