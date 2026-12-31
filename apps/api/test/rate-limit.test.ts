import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import type { AppEnv } from '../src/core/context.ts';
import { ApiError } from '../src/core/errors.ts';
import { rateLimit } from '../src/core/rate-limit.ts';

/** App with a limit of two requests per minute and a clock moved by hand. */
function buildApp({ by }: { readonly by?: 'address' | 'user' } = {}) {
    const clock = { now: 0 };
    const app = new Hono<AppEnv>();
    app.onError((error, c) =>
        error instanceof ApiError ? c.json(error.toResponse(), error.status) : c.text('', 500)
    );
    app.use(async (c, next) => {
        c.set('clientIp', c.req.header('x-ip') ?? '');
        c.set('actor', { id: c.req.header('x-user') ?? '', name: '', email: '', role: 'admin' });
        await next();
    });
    app.use(rateLimit({ limit: 2, windowMs: 60_000, by, now: () => clock.now }));
    app.get('/', (c) => c.text('ok'));
    const send = (headers: Record<string, string>) => app.request('/', { headers });
    return { clock, send };
}

describe('rateLimit', () => {
    it('rejects the excess, says when to come back and starts again', async () => {
        const { clock, send } = buildApp();
        await send({ 'x-ip': 'a' });
        await send({ 'x-ip': 'a' });
        clock.now = 45_000;

        const rejected = await send({ 'x-ip': 'a' });
        const other = await send({ 'x-ip': 'b' });
        clock.now = 60_000;
        const later = await send({ 'x-ip': 'a' });

        expect(rejected.status).toBe(429);
        expect(rejected.headers.get('retry-after')).toBe('15');
        expect(await rejected.json()).toMatchObject({ error: { code: 'rate_limited' } });
        expect(other.status).toBe(200);
        expect(later.status).toBe(200);
    });

    it('counts each user apart when they share an address', async () => {
        const { send } = buildApp({ by: 'user' });
        await send({ 'x-ip': 'office', 'x-user': 'ana' });
        await send({ 'x-ip': 'office', 'x-user': 'ana' });

        const same = await send({ 'x-ip': 'home', 'x-user': 'ana' });
        const other = await send({ 'x-ip': 'office', 'x-user': 'luis' });

        expect(same.status).toBe(429);
        expect(other.status).toBe(200);
    });
});
