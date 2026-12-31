import { serviceAdminResponseSchema } from '@repo/schemas';
import { describe, expect, it } from 'vitest';
import { BlockedError } from '../src/http-client.ts';
import { createLoadApi, type LoadApi, LoadApiError } from '../src/load/api.ts';
import { createMediaLoader } from '../src/load/files.ts';
import { createJournal } from '../src/load/journal.ts';
import { ensurePublished } from '../src/load/load-content.ts';
import { chooseUsersPassword, LOCAL_USERS_PASSWORD } from '../src/load/users.ts';

const PNG = new Uint8Array(Buffer.from('\u0089PNG\r\n', 'latin1'));
const URLS = ['https://aluplast.com.ar/media/a.png', 'https://aluplast.com.ar/media/b.png'];

/** API that answers every upload with an error. */
const brokenApi = (status: number): LoadApi => ({
    send: async () => {
        throw new LoadApiError('rejected', status);
    },
    listAll: async () => [],
    listWithTrash: async () => [],
    access: async () => undefined,
    upload: async () => undefined
});

describe('createLoadApi', () => {
    it('waits when the API asks for it and does not tell what was sent', async () => {
        const answers = [
            new Response(null, { status: 429, headers: { 'Retry-After': '0.01' } }),
            Response.json(
                {
                    error: { code: 'unauthenticated', message: 'Wrong credentials', requestId: 'x' }
                },
                { status: 401 }
            )
        ];
        const secret = 'a secret password';

        const signIn = createLoadApi({
            origin: 'http://localhost:4324',
            email: 'admin@example.com',
            password: secret,
            fetchFn: async () => answers.shift() ?? new Response()
        });

        await expect(signIn).rejects.toThrow(/401/);
        await expect(signIn).rejects.not.toThrow(secret);
        expect(answers).toEqual([]);
    });
});

describe('chooseUsersPassword', () => {
    it('uses the public one only in this machine', () => {
        const given = LOCAL_USERS_PASSWORD;

        expect(chooseUsersPassword({ given: undefined, isLocal: true })).toBe(given);
        expect(() => chooseUsersPassword({ given, isLocal: false })).toThrow('pública');
        expect(() => chooseUsersPassword({ given: undefined, isLocal: false })).toThrow('8');
        expect(chooseUsersPassword({ given: 'Otra#7ko', isLocal: false })).toBe('Otra#7ko');
    });
});

describe('createMediaLoader', () => {
    it('goes on without files when the API has no storage', async () => {
        const journal = createJournal();
        const media = await createMediaLoader({
            api: brokenApi(503),
            source: async () => PNG,
            journal
        });

        expect(await media.load({ urls: URLS, altText: 'Foto' })).toEqual([]);
        expect(journal.notes).toHaveLength(1);
        expect(journal.problems).toEqual([]);
    });

    it('writes down each file that fails, once', async () => {
        const journal = createJournal();
        const media = await createMediaLoader({
            api: brokenApi(400),
            source: async ({ url }) => (url.endsWith('a.png') ? null : PNG),
            journal
        });

        await media.load({ urls: URLS, altText: 'Foto' });
        await media.load({ urls: URLS, altText: 'Foto' });

        expect(journal.problems).toHaveLength(2);
    });

    it('describes once the pictures of an earlier run, and a failure does not stop it', async () => {
        const stored = URLS.map((url) => ({
            id: url,
            kind: 'image',
            status: 'ready',
            provider: 'local',
            originalName: new URL(url).pathname.slice(1),
            altText: null
        }));
        const sent: string[] = [];
        const api = {
            ...brokenApi(400),
            listAll: async () => stored,
            send: async ({ path, body }: { path: string; body: unknown }) => {
                sent.push(`${path} ${JSON.stringify(body)}`);
                if (path.endsWith(URLS[1] ?? '')) throw new Error('falló');
                return {};
            }
        } as unknown as LoadApi;
        const journal = createJournal();
        const media = await createMediaLoader({ api, source: null, journal });

        for (const url of [...URLS, ...URLS.slice(0, 1)]) {
            await media.describe({ url, altText: 'Una puerta' });
        }

        expect(sent).toEqual(
            URLS.map((url) => `/admin/media/${url} ${JSON.stringify({ altText: 'Una puerta' })}`)
        );
        expect(journal.problems).toHaveLength(1);
    });

    it('stops when the old site refuses the access', async () => {
        const media = await createMediaLoader({
            api: brokenApi(400),
            source: async () => {
                throw new BlockedError('refused');
            },
            journal: createJournal()
        });

        await expect(media.load({ urls: URLS, altText: 'Foto' })).rejects.toThrow(BlockedError);
        // It is not one more problem of the item: the whole load ends.
        const item = ensurePublished({
            context: { api: brokenApi(400), media, journal: createJournal() },
            what: 'Servicios',
            path: '/admin/services',
            name: 'Uno',
            existing: undefined,
            schema: serviceAdminResponseSchema,
            prepare: async () => ({ files: await media.load({ urls: URLS, altText: 'Foto' }) })
        });
        await expect(item).rejects.toThrow(BlockedError);
    });
});
