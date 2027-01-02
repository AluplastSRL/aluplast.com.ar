import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const KEY = 'k'.repeat(32);

/** Asks the API with these settings and answers what was sent to it. */
async function ask(settings: Record<string, string>) {
    for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
    const fetch = vi.fn(async (_url: URL, _options: RequestInit) => Response.json({ items: [] }));
    vi.stubGlobal('fetch', fetch);
    const { requestSite } = await import('../src/lib/api.ts');
    const answer = await requestSite({ path: '/projects', schema: z.object({}) });
    return { answer, options: fetch.mock.calls[0]?.[1] };
}

describe('requestSite', () => {
    beforeEach(() => vi.resetModules());
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    it('identifies the site with its key, and never takes it to another address', async () => {
        const { answer, options } = await ask({ SITE_KEY: KEY, CLIENT_IP_HEADER: 'x-real-ip' });

        expect(answer.status).toBe('ok');
        expect(options?.headers).toEqual({ 'x-site-key': KEY });
        expect(options?.redirect).toBe('error');
    });

    it('sends nothing when there is no key', async () => {
        expect((await ask({})).options?.headers).toEqual({});
    });
});
