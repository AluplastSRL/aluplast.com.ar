import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSignedToken, readSignedToken } from '../src/core/signed-token.ts';

afterEach(() => {
    vi.useRealTimers();
});

const secret = 'a secret only for this test';
const create = () =>
    createSignedToken({
        secret,
        purpose: 'preview',
        value: 'project/design/1',
        expiresAt: new Date(Date.now() + 60_000)
    });
const read = (token: string, purpose: 'preview' | 'upload' = 'preview') =>
    readSignedToken({ secret, purpose, token });

describe('signed tokens', () => {
    it('stop working when their time is over', () => {
        vi.useFakeTimers();
        const token = create();

        vi.advanceTimersByTime(59_999);
        const before = read(token);
        vi.advanceTimersByTime(1);

        expect(before).toBe('project/design/1');
        expect(read(token)).toBeNull();
    });

    it('work only for their use and with the secret that signed them', () => {
        const token = create();

        expect(read(token, 'upload')).toBeNull();
        expect(readSignedToken({ secret: 'another', purpose: 'preview', token })).toBeNull();
    });

    it('cannot be altered', () => {
        const [body = '', signature = ''] = create().split('.');
        const payload = JSON.parse(Buffer.from(body, 'base64url').toString()) as object;
        const later = Buffer.from(
            JSON.stringify({ ...payload, expiresAt: Date.now() + 9_000_000 })
        ).toString('base64url');

        const altered = [
            `${later}.${signature}`,
            body,
            `${body}.`,
            `${body}.${signature}.x`,
            '.',
            ''
        ];

        expect(altered.map((token) => read(token))).toEqual(altered.map(() => null));
    });
});
