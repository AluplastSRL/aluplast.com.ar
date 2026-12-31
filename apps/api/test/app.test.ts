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
    isProduction = false
}: {
    readonly checkDatabase?: () => Promise<void>;
    readonly isProduction?: boolean;
} = {}) {
    const logger = createLogger({ level: 'error', write: () => undefined });
    const { db } = createDbClient({ connectionString: 'postgres://127.0.0.1:1/none' });
    const config = { ...testConfig, isProduction };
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
