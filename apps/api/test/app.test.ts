import { createDbClient } from '@repo/db';
import { createLogger } from '@repo/logger';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { createAuth } from '../src/auth/auth.ts';
import { testConfig } from './support.ts';

const failing = async () => Promise.reject(new Error('password=hunter2'));

/** API whose database is never reached: nothing listens on that port. */
function buildApp({
    checkDatabase = async () => undefined,
    isProduction = false,
    clientIpHeader = testConfig.clientIpHeader,
    siteKey = null
}: {
    readonly checkDatabase?: () => Promise<void>;
    readonly isProduction?: boolean;
    readonly clientIpHeader?: string | null;
    readonly siteKey?: string | null;
} = {}) {
    const logger = createLogger({ level: 'error', write: () => undefined });
    const { db } = createDbClient({ connectionString: 'postgres://127.0.0.1:1/none' });
    const config = { ...testConfig, isProduction, clientIpHeader, siteKey };
    const auth = createAuth({ db, config, logger });
    return createApp({ checkDatabase, services: { db, auth, config, logger } });
}

describe('API probes', () => {
    it('reports liveness without touching the database', async () => {
        const response = await buildApp({ checkDatabase: failing }).request('/health');

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ status: 'ok' });
    });

    it('reports readiness when the database answers', async () => {
        const response = await buildApp().request('/ready');

        expect(response.status).toBe(200);
    });

    it('answers 503 without details when the database fails', async () => {
        const response = await buildApp({ checkDatabase: failing }).request('/ready');

        expect(response.status).toBe(503);
        expect(await response.json()).toEqual({ status: 'unavailable' });
    });
});

describe('API document', () => {
    const paths = async () => {
        const response = await buildApp().request('/api/v1/openapi.json');
        const document = (await response.json()) as {
            paths: Record<string, Record<string, { 'x-permission'?: string }>>;
        };
        return Object.entries(document.paths);
    };

    it('declares a permission in every panel operation', async () => {
        const operations = (await paths())
            .filter(([path]) => path.includes('/admin/'))
            .flatMap(([path, methods]) =>
                Object.entries(methods).map(([method, operation]) => ({
                    operation: `${method} ${path}`,
                    permission: operation['x-permission']
                }))
            );

        expect(operations.length).toBeGreaterThan(0);
        expect(operations.filter(({ permission }) => permission === undefined)).toEqual([]);
    });

    it('is hidden in production', async () => {
        const response = await buildApp({ isProduction: true }).request('/api/v1/openapi.json');

        expect(response.status).toBe(404);
    });
});

describe('API errors', () => {
    it('answers unknown paths with the common format', async () => {
        const response = await buildApp().request('/api/v1/unknown');

        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({
            error: { code: 'not_found', message: 'Not found' }
        });
    });

    it('hides the detail of unexpected failures', async () => {
        const app = buildApp();
        app.get('/api/v1/broken', () => {
            throw new Error('password=hunter2');
        });

        const response = await app.request('/api/v1/broken');

        expect(response.status).toBe(500);
        expect(await response.text()).not.toContain('hunter2');
    });

    it('allows each origin only where it belongs', async () => {
        const origin = testConfig.siteUrls.design;
        const app = buildApp();

        const site = await app.request('/api/v1/unknown', { headers: { origin } });
        const panel = await app.request('/api/v1/admin/me', { headers: { origin } });

        expect(site.headers.get('access-control-allow-origin')).toBe(origin);
        expect(panel.headers.get('access-control-allow-origin')).not.toBe(origin);
    });
});

describe('API protections', () => {
    it('stops a flood with an answer that the panel can read', async () => {
        const app = buildApp();
        const headers = { origin: testConfig.adminUrl };
        for (let sent = 0; sent < 1200; sent += 1) await app.request('/api/v1/admin/none');

        const rejected = await app.request('/api/v1/admin/none', { headers });
        const probe = await app.request('/health');

        expect(rejected.status).toBe(429);
        expect(rejected.headers.get('retry-after')).not.toBeNull();
        expect(rejected.headers.get('access-control-allow-origin')).toBe(testConfig.adminUrl);
        expect(probe.status).toBe(200);
    });

    it('does not make every visitor share one limit when it cannot tell them apart', async () => {
        const app = buildApp({ isProduction: true, clientIpHeader: null });
        for (let sent = 0; sent < 1200; sent += 1) await app.request('/api/v1/admin/none');

        expect((await app.request('/api/v1/admin/none')).status).not.toBe(429);
    });

    it('rejects a body of more than one megabyte', async () => {
        const response = await buildApp().request('/api/v1/orders', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ message: 'a'.repeat(1024 * 1024) })
        });

        expect(response.status).toBe(413);
        expect(await response.json()).toMatchObject({ error: { code: 'payload_too_large' } });
    });

    it('compresses its answers only for whoever accepts it', async () => {
        const app = buildApp();
        const path = '/api/v1/openapi.json';
        const plain = await app.request(path);
        const compressed = await app.request(path, { headers: { 'accept-encoding': 'gzip' } });
        const size = (await compressed.clone().arrayBuffer()).byteLength;
        const text = await new Response(
            compressed.body?.pipeThrough(new DecompressionStream('gzip'))
        ).text();

        expect(plain.headers.get('content-encoding')).toBeNull();
        expect(compressed.headers.get('content-encoding')).toBe('gzip');
        expect(compressed.headers.get('vary')?.toLowerCase()).toContain('accept-encoding');
        expect(text).toBe(await plain.text());
        expect(size).toBeLessThan(text.length / 5);
    });
});

describe('General limit', () => {
    it('does not count the reading of a site that has the key', async () => {
        const siteKey = 'k'.repeat(32);
        const app = buildApp({ siteKey });
        const ask = async (path: string, key?: string, method = 'GET') => {
            const headers = { 'x-test-ip': '203.0.113.7', ...(key && { 'x-site-key': key }) };
            return (await app.request(path, { method, headers })).status;
        };
        // An unknown site is rejected before the database.
        const path = '/api/v1/sites/none/projects';
        await Promise.all(Array.from({ length: 1200 }, () => ask(path)));

        expect(await ask(path)).toBe(429);
        expect(await ask(path, 'another key')).toBe(429);
        expect(await ask(path, siteKey)).toBe(400);
        // The key only opens the public content.
        expect(await ask('/api/v1/admin/orders', siteKey)).toBe(429);
        expect(await ask(path, siteKey, 'POST')).toBe(429);
    });

    it('leaves the limit whole for who shares the address of the site', async () => {
        const siteKey = 'k'.repeat(32);
        const app = buildApp({ siteKey });
        const ask = async (headers = {}) =>
            (await app.request('/api/v1/sites/none/projects', { headers })).status;
        await Promise.all(Array.from({ length: 1201 }, () => ask({ 'x-site-key': siteKey })));

        expect(await ask()).toBe(400);
    });
});
