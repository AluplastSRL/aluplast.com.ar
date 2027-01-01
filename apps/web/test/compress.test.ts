import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { compressPage } from '../src/lib/compress.ts';

const ask = (encoding?: string) =>
    new Request('http://localhost/', {
        headers: encoding === undefined ? {} : { 'accept-encoding': encoding }
    });
const page = () =>
    new Response('<p>Página</p>', { status: 503, headers: { 'content-type': 'text/html' } });

describe('compressPage', () => {
    it('compresses a page and keeps its status', async () => {
        const answer = compressPage({ request: ask('gzip, br'), response: page() });

        expect(answer.status).toBe(503);
        expect(answer.headers.get('content-encoding')).toBe('gzip');
        const text = gunzipSync(Buffer.from(await answer.arrayBuffer())).toString();
        expect(text).toBe('<p>Página</p>');
    });

    it.each([undefined, 'br', 'gzip;q=0'])('leaves it as it is for %s', async (encoding) => {
        const answer = compressPage({ request: ask(encoding), response: page() });

        expect(answer.headers.get('content-encoding')).toBeNull();
        expect(answer.headers.get('vary')).toBe('Accept-Encoding');
        await expect(answer.text()).resolves.toBe('<p>Página</p>');
    });

    it('does not touch a redirect or a file', () => {
        const redirect = new Response(null, { status: 301 });
        const picture = new Response('x', { headers: { 'content-type': 'image/png' } });

        expect(compressPage({ request: ask('gzip'), response: redirect })).toBe(redirect);
        expect(compressPage({ request: ask('gzip'), response: picture })).toBe(picture);
    });
});
