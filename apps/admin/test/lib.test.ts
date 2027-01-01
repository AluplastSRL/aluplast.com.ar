import { signInSchema, userSchema } from '@repo/schemas';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
    changePasswordFormSchema,
    newPasswordFormSchema
} from '../src/features/session/password-form.ts';
import { claimData } from '../src/features/session/session.ts';
import { apiRequest } from '../src/lib/api-client.ts';
import { ApiRequestError, describeError } from '../src/lib/api-error.ts';
import { contentPolicy } from '../src/lib/content-policy.ts';
import { formatDateTime } from '../src/lib/dates.ts';
import { applyFieldErrors } from '../src/lib/form-errors.ts';
import { configureFormMessages, translateMessage } from '../src/lib/form-messages.ts';
import { createQueryClient } from '../src/lib/query-client.ts';
import { safeReturnPath } from '../src/lib/return-path.ts';

vi.mock('../src/lib/api-url.ts', () => ({ getApiUrl: () => 'http://localhost:4324' }));

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => vi.stubGlobal('fetch', fetchMock));
afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
});

const failure = (code: string, status: number) =>
    Response.json({ error: { code, message: 'For developers' } }, { status });

describe('apiRequest', () => {
    const schema = z.object({ id: z.string() });

    it('sends the session and leaves empty filters out', async () => {
        fetchMock.mockResolvedValue(Response.json({ id: 'a', extra: 1 }));

        const data = await apiRequest({
            path: '/things',
            schema,
            query: { q: '', role: undefined, page: 2 }
        });

        const [url, options] = fetchMock.mock.calls[0] ?? [];
        expect(String(url)).toBe('http://localhost:4324/things?page=2');
        expect(options).toMatchObject({ credentials: 'include', method: 'GET' });
        expect(data).toEqual({ id: 'a' });
    });

    it.each([
        ['an error of the API', () => Promise.resolve(failure('conflict', 409)), 'conflict'],
        [
            'a proxy error',
            () => Promise.resolve(new Response('<html>', { status: 502 })),
            'internal'
        ],
        ['no connection', () => Promise.reject(new TypeError('failed')), 'network'],
        ['another shape', () => Promise.resolve(Response.json({ id: 1 })), 'invalid_response']
    ])('explains %s', async (_name, answer, code) => {
        fetchMock.mockImplementation(answer);

        await expect(apiRequest({ path: '/things', schema })).rejects.toMatchObject({ code });
    });

    it.each([
        ['does not answer', () => new Promise<Response>(() => undefined)],
        ['cuts its answer', () => Promise.resolve(new Response('{'))]
    ])('stops waiting when the API %s', async (_name, answer) => {
        fetchMock.mockImplementation((_url, options) => {
            // The browser ends the request and the reading of its answer with the signal.
            const ended = new Promise<never>((_, reject) => {
                options?.signal?.addEventListener('abort', () => reject(options.signal?.reason));
            });
            return Promise.race([answer(), ended]).then((response) =>
                Object.assign(response, { text: () => ended })
            );
        });

        const request = apiRequest({ path: '/things', schema, timeoutMs: 10 });

        await expect(request).rejects.toMatchObject({ code: 'timeout' });
    });

    it('does not explain as a failure what was cancelled here', async () => {
        const controller = new AbortController();
        fetchMock.mockImplementation(
            (_url, options) =>
                new Promise((_, reject) => {
                    options?.signal?.addEventListener('abort', () =>
                        reject(options.signal?.reason)
                    );
                })
        );

        const request = apiRequest({ path: '/things', schema, signal: controller.signal });
        controller.abort();

        await expect(request).rejects.toMatchObject({ name: 'AbortError' });
    });

    it('does not show developer messages to people', () => {
        const error = new ApiRequestError({ code: 'conflict', message: 'For developers' });

        expect(describeError({ error })).not.toContain('developers');
        expect(describeError({ error, overrides: { conflict: 'Repetido' } })).toBe('Repetido');
        expect(describeError({ error: new Error('boom') })).not.toContain('boom');
    });
});

describe('contentPolicy', () => {
    it('only lets the panel run its own code and talk to the API', () => {
        const policy = contentPolicy({ nonce: 'abc', apiUrl: 'https://api.example.com/v1' });

        expect(policy.split('; ')).toEqual(
            expect.arrayContaining([
                "script-src 'self' 'nonce-abc'",
                "connect-src 'self' https://api.example.com",
                "img-src 'self' data: blob: https://api.example.com",
                "frame-ancestors 'none'"
            ])
        );
    });
});

describe('createQueryClient', () => {
    const unauthenticated = () =>
        Promise.reject(new ApiRequestError({ code: 'unauthenticated', message: '' }));

    it('reports the end of the session, except in public requests', async () => {
        const onSessionEnd = vi.fn();
        const onForbidden = vi.fn();
        const client = createQueryClient({ onSessionEnd, onForbidden });
        const run = (meta: { isPublic?: boolean }) =>
            client
                .getMutationCache()
                .build(client, { mutationFn: unauthenticated, meta })
                .execute(undefined)
                .catch(() => undefined);

        await run({ isPublic: true });
        const afterPublic = onSessionEnd.mock.calls.length;
        await run({});
        await client.fetchQuery({ queryKey: ['x'], queryFn: unauthenticated }).catch(() => null);

        expect(afterPublic).toBe(0);
        expect(onSessionEnd).toHaveBeenCalledTimes(2);
        expect(onForbidden).not.toHaveBeenCalled();
    });

    it('drops the data of the previous user and keeps the own', async () => {
        const noop = () => undefined;
        const client = createQueryClient({ onSessionEnd: noop, onForbidden: noop });
        claimData({ queryClient: client, userId: 'a' });
        client.setQueryData(['users'], ['private']);

        claimData({ queryClient: client, userId: 'a' });
        const own = client.getQueryData(['users']);
        claimData({ queryClient: client, userId: 'b' });

        expect(own).toEqual(['private']);
        expect(client.getQueryData(['users'])).toBeUndefined();
    });
});

describe('safeReturnPath', () => {
    it.each([
        ['/usuarios/?role=admin', '/usuarios/?role=admin'],
        [undefined, '/'],
        ['https://example.com/', '/'],
        ['//example.com/', '/'],
        ['/\\example.com/', '/'],
        ['/\t/example.com/', '/'],
        ['/.//example.com/', '/'],
        ['javascript:alert(1)', '/']
    ])('turns %s into %s', (path, expected) => {
        expect(safeReturnPath({ path })).toBe(expected);
    });
});

describe('form messages', () => {
    beforeAll(configureFormMessages);

    const messageOf = (schema: z.ZodType, value: unknown) =>
        schema.safeParse(value).error?.issues.map(({ message }) => message);

    it('explain the shared rules in Spanish', () => {
        expect(messageOf(signInSchema, { email: '', password: '' })).toEqual([
            'Complete este campo.',
            'Complete este campo.'
        ]);
        expect(messageOf(signInSchema.shape.email, 'persona@')).toEqual([
            'Escriba un correo válido, por ejemplo nombre@empresa.com.'
        ]);
        expect(messageOf(userSchema.shape.role, 'owner')).toEqual(['Elija una de las opciones.']);
        expect(messageOf(newPasswordFormSchema.shape.newPassword, 'corta')).toEqual([
            'Use al menos 8 caracteres.',
            'Must have lowercase, uppercase, a number and a symbol'
        ]);
    });

    it('check that the password was repeated', () => {
        const newPassword = 'Una frase larga 1!';

        expect(messageOf(newPasswordFormSchema, { newPassword, confirmation: 'otra' })).toEqual([
            'Must be the same password'
        ]);
        expect(translateMessage('Must be the same password')).toBe('Las contraseñas no coinciden.');
        expect(translateMessage('Must have lowercase, uppercase, a number and a symbol')).toContain(
            'reglas de la contraseña'
        );
        expect(
            changePasswordFormSchema.safeParse({
                currentPassword: 'x',
                newPassword,
                confirmation: newPassword
            }).success
        ).toBe(true);
    });
});

describe('applyFieldErrors', () => {
    it('marks the known fields and tells when some are missing', () => {
        const setError = vi.fn();
        const build = (...paths: string[]) =>
            new ApiRequestError({
                code: 'validation_failed',
                message: '',
                fields: paths.map((path) => ({ path, message: 'English' }))
            });

        const all = applyFieldErrors({ error: build('name'), fields: ['name'], setError });
        const some = applyFieldErrors({ error: build('name', 'x'), fields: ['name'], setError });

        expect([all, some]).toEqual([true, false]);
        expect(setError).toHaveBeenCalledWith('name', { message: 'Revise este dato.' });
    });
});

it('shows dates of Argentina', () => {
    expect(formatDateTime({ value: '2026-12-31T17:30:00.000Z' })).toBe('31/12/26, 14:30');
});
