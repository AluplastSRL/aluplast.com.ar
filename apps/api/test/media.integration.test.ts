import { mediaAssets } from '@repo/db';
import { type MediaUploadTicket, mediaAdminResponseSchema } from '@repo/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPanel, createTestApi, type Panel, PNG, type TestApi } from './support.ts';

let api: TestApi;
let panel: Panel;

beforeAll(async () => {
    api = await createTestApi();
    panel = createPanel({ api, cookie: (await api.createUser('admin')).cookie });
});
afterAll(async () => api.drop());

const ask = (byteSize = PNG.length) =>
    panel<MediaUploadTicket>('POST', '/media/uploads', {
        kind: 'image',
        originalName: '../../etc/passwd.png',
        mimeType: 'image/png',
        byteSize,
        altText: 'Frente de una casa'
    });
const send = (url: string, bytes: Uint8Array<ArrayBuffer>) =>
    api.app.request(url, { method: 'PUT', body: bytes });

describe('media library', () => {
    it('receives, confirms and serves a file with its real size', async () => {
        const { media, upload } = await ask();

        await panel('POST', `/media/${media.id}/confirm`, undefined, 409);
        const sent = await send(upload.url, new Uint8Array(PNG));
        const confirmed = await panel<object>('POST', `/media/${media.id}/confirm`);
        const served = await api.app.request(media.url);

        expect(sent.status).toBe(204);
        expect(media.storageKey).not.toContain('passwd');
        expect(mediaAdminResponseSchema.parse(confirmed)).toMatchObject({
            status: 'ready',
            width: 1,
            height: 1
        });
        expect(served.headers.get('content-type')).toBe('image/png');
        expect(served.headers.get('cross-origin-resource-policy')).toBe('cross-origin');
        expect(Buffer.from(await served.arrayBuffer()).equals(PNG)).toBe(true);
    });

    it('rejects a file larger than announced and an altered address', async () => {
        const { media, upload } = await ask(10);

        const large = await send(upload.url, new Uint8Array(PNG));
        const altered = await send(`${upload.url}x`, new Uint8Array(PNG));

        expect([large.status, altered.status]).toEqual([413, 404]);
        await panel('POST', `/media/${media.id}/confirm`, undefined, 409);
    });

    it('rejects content that is not what was announced', async () => {
        const html = new TextEncoder().encode('<script>alert(1)</script>');
        const { media, upload } = await ask(html.length);
        await send(upload.url, html);

        await panel('POST', `/media/${media.id}/confirm`, undefined, 400);

        expect((await api.app.request(media.url)).status).toBe(404);
    });

    it('does not let the upload address replace or recreate a file', async () => {
        const { media, upload } = await ask();
        const bytes = new Uint8Array(PNG);
        await send(upload.url, bytes);

        const again = await send(upload.url, bytes);
        await panel('POST', `/media/${media.id}/confirm`);
        const confirmed = await send(upload.url, bytes);
        await panel('DELETE', `/media/${media.id}`);
        await panel('POST', `/media/${media.id}/confirm`, undefined, 404);
        await panel('POST', `/media/${media.id}/purge`);
        const purged = await send(upload.url, bytes);

        expect([again.status, confirmed.status, purged.status]).toEqual([409, 404, 404]);
        expect((await api.app.request(media.url)).status).toBe(404);
    });

    it('rejects an image with impossible dimensions', async () => {
        const huge = new Uint8Array(PNG);
        huge.fill(0xff, 16, 20);
        const { media, upload } = await ask();
        await send(upload.url, huge);

        await panel('POST', `/media/${media.id}/confirm`, undefined, 400);
    });

    it('protects the files in use until the content releases them', async () => {
        const { media, upload } = await ask();
        await send(upload.url, new Uint8Array(PNG));
        const line = { name: 'Línea', slug: 'linea-con-foto', coverMediaId: media.id };
        await panel('POST', '/lines', line, 400);
        await panel('POST', `/media/${media.id}/confirm`);
        const { id } = await panel<{ id: string }>('POST', '/lines', line);

        await panel('DELETE', `/media/${media.id}`, undefined, 409);
        await panel('PATCH', `/lines/${id}`, { coverMediaId: null });
        await panel('DELETE', `/media/${media.id}`);
        await panel('POST', '/lines', { ...line, slug: 'otra' }, 400);
        await panel('POST', `/media/${media.id}/purge`);

        expect(
            await api.db.select().from(mediaAssets).where(eq(mediaAssets.id, media.id))
        ).toHaveLength(0);
        expect((await api.app.request(media.url)).status).toBe(404);
    });

    it('keeps each YouTube video once and brings it back from the trash', async () => {
        const add = (title: string) =>
            panel<{ id: string; originalName: string; deletedAt: string | null }>(
                'POST',
                '/media/youtube',
                { videoId: 'abcdefghijk', title }
            );

        const [first, atOnce] = await Promise.all([add('Uno'), add('Uno')]);
        await panel('DELETE', `/media/${first.id}`);
        const editor = createPanel({ api, cookie: (await api.createUser('user')).cookie });
        await editor('POST', '/media/youtube', { videoId: 'abcdefghijk', title: 'Uno' }, 403);
        const again = await add('Otro título');

        expect(atOnce.id).toBe(first.id);
        expect(again).toMatchObject({ id: first.id, originalName: 'Uno', deletedAt: null });
    });

    it('is not available in production without a provider', async () => {
        const production = await createTestApi({ config: { isProduction: true } });
        try {
            const { cookie } = await production.createUser('admin');
            const own = createPanel({ api: production, cookie });
            const body = {
                kind: 'image',
                originalName: 'a.png',
                mimeType: 'image/png',
                byteSize: 1,
                altText: 'Foto'
            };

            await own('POST', '/media/uploads', body, 503);

            const file = await production.request('/api/v1/local-media/a.png');
            expect(file.status).toBe(404);
        } finally {
            await production.drop();
        }
    });
});
