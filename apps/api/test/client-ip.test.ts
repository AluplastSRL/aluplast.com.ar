import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { resolveClientIp } from '../src/core/client-ip.ts';

const resolve = async (value: string | null) => {
    const app = new Hono().get('/', (c) => c.text(resolveClientIp({ c, header: 'x-ip' })));
    return (await app.request('/', value === null ? {} : { headers: { 'x-ip': value } })).text();
};

describe('resolveClientIp', () => {
    it.each([
        ['203.0.113.7', '203.0.113.7'],
        ['198.51.100.1, 203.0.113.7', '203.0.113.7'],
        ['::ffff:203.0.113.7', '203.0.113.7'],
        ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2::'],
        ['2001:DB8:1:2::9', '2001:db8:1:2::'],
        ['2001:db8::1', '2001:db8:0:0::'],
        ['::1', '0:0:0:0::'],
        ['not an address', 'unknown'],
        [null, 'unknown']
    ])('reads %s as %s', async (value, expected) => {
        expect(await resolve(value)).toBe(expected);
    });
});
