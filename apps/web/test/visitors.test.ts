import { createVisitorLimit } from '@repo/config';
import { describe, expect, it } from 'vitest';
import { secondsToWait } from '../src/lib/visitors.ts';

const visit = (address?: string) =>
    new Request('http://localhost/', { headers: address ? { 'x-real-ip': address } : {} });

describe('secondsToWait', () => {
    it('stops only the visitor that asks for too many pages', () => {
        const visitors = createVisitorLimit({ limit: 1, windowMs: 60_000, now: () => 0 });
        const wait = (address?: string) =>
            secondsToWait({ request: visit(address), header: 'x-real-ip', visitors });

        expect(wait('203.0.113.7')).toBeNull();
        expect(wait('203.0.113.7')).toBe(60);
        expect(wait('203.0.113.8')).toBeNull();
    });

    it('limits nobody if the visitor is unknown', () => {
        const visitors = createVisitorLimit({ limit: 0, windowMs: 60_000 });

        expect(secondsToWait({ request: visit(), header: 'x-real-ip', visitors })).toBeNull();
        expect(secondsToWait({ request: visit('203.0.113.7'), header: null, visitors })).toBeNull();
    });
});
