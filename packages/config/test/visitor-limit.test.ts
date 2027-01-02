import { describe, expect, it } from 'vitest';
import { createVisitorLimit, readForwardedAddress } from '../src/index.ts';

describe('createVisitorLimit', () => {
    it('counts each key apart and starts again after the window', () => {
        let time = 0;
        const limit = createVisitorLimit({ limit: 1, windowMs: 60_000, now: () => time });
        limit.count({ key: 'a' });
        time = 45_000;

        const [rejected, other] = [limit.count({ key: 'a' }), limit.count({ key: 'b' })];
        time = 60_000;

        expect(rejected).toBe(15);
        expect(other).toBeNull();
        expect(limit.count({ key: 'a' })).toBeNull();
    });
});

describe('readForwardedAddress', () => {
    it('trusts only the last entry, which the proxy wrote', () => {
        expect(readForwardedAddress({ value: '198.51.100.1, 203.0.113.7' })).toBe('203.0.113.7');
        expect(readForwardedAddress({ value: 'not an address' })).toBeNull();
        expect(readForwardedAddress({ value: null })).toBeNull();
    });
});
