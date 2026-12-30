import { createLogger } from '@repo/logger';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';

const logger = createLogger({ level: 'error', write: () => undefined });
const failing = async () => Promise.reject(new Error('password=hunter2'));

describe('API probes', () => {
    it('reports liveness without touching the database', async () => {
        const app = createApp({ checkDatabase: failing, logger });

        const response = await app.request('/health');

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ status: 'ok' });
    });

    it('reports readiness when the database answers', async () => {
        const app = createApp({ checkDatabase: async () => undefined, logger });

        const response = await app.request('/ready');

        expect(response.status).toBe(200);
    });

    it('answers 503 without details when the database fails', async () => {
        const app = createApp({ checkDatabase: failing, logger });

        const response = await app.request('/ready');

        expect(response.status).toBe(503);
        expect(await response.json()).toEqual({ status: 'unavailable' });
    });
});
