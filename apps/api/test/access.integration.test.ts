import { auditEvents, emailOutbox, sessions, verifications } from '@repo/db';
import type { UserInviteResponse, UserPasswordLinkResponse } from '@repo/schemas';

import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { deleteExpiredAccess } from '../src/auth/cleanup.ts';
import { createFirstAdmin } from '../src/auth/first-admin.ts';
import { createPasswordLink } from '../src/auth/password-link.ts';
import { createTestApi, PASSWORD, readCookies, type TestApi } from './support.ts';

let api: TestApi;
const DAY = 24 * 60 * 60 * 1000;
let admin: Awaited<ReturnType<TestApi['createUser']>>;

beforeAll(async () => {
    api = await createTestApi();
    admin = await api.createUser('admin');
});
afterAll(async () => api.drop());

const tokenOf = (url: string) => new URLSearchParams(new URL(url).hash.slice(1)).get('token');
const setPassword = (token: string | null, newPassword: string) =>
    api.request('/api/auth/reset-password', { method: 'POST', body: { token, newPassword } });
const me = (cookie?: string) => api.request('/api/v1/admin/me', cookie ? { cookie } : {});
const post = (path: string, body: unknown = undefined, cookie = admin.cookie) =>
    api.request(`/api/v1/admin${path}`, { method: 'POST', body, cookie });

describe('sign in', () => {
    it('opens a session with a protected cookie', async () => {
        const response = await api.signIn(admin.email);
        const cookie = response.headers.get('set-cookie') ?? '';

        expect(response.status).toBe(200);
        expect(cookie).toMatch(/HttpOnly/i);
        expect(cookie).toMatch(/SameSite=Lax/i);
    });

    it('answers the same for a wrong password and an unknown email', async () => {
        const wrong = await api.signIn(admin.email, 'not the password');
        const unknown = await api.signIn('nobody@example.com');

        expect([wrong.status, unknown.status]).toEqual([401, 401]);
        expect(await wrong.json()).toEqual(await unknown.json());
    });

    it('has no public registration nor profile changes', async () => {
        const body = { name: 'X', email: 'new@example.com', password: PASSWORD };
        const signUp = await api.request('/api/auth/sign-up/email', { method: 'POST', body });
        const update = await api.request('/api/auth/update-user', {
            method: 'POST',
            body: { name: 'X', role: 'admin' },
            cookie: admin.cookie
        });

        expect(signUp.status).toBeGreaterThanOrEqual(400);
        expect(update.status).toBe(404);
    });

    it('limits the attempts from one address, without trusting a forged header', async () => {
        const attempt = (index: number) =>
            api.request('/api/auth/sign-in/email', {
                method: 'POST',
                body: { email: admin.email, password: 'not the password' },
                headers: { 'x-test-ip': '192.0.2.1', 'x-resolved-client-ip': `192.0.2.${index}` }
            });

        const statuses: number[] = [];
        for (let index = 0; index < 7; index += 1) statuses.push((await attempt(index)).status);

        expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
        expect(statuses.at(-1)).toBe(429);
    });
});

describe('attempt limits', () => {
    it.each([
        ['request-password-reset', 5, { email: 'nobody@example.com' }],
        ['reset-password', 10, { token: 'x', newPassword: 'A long new passw0rd!' }],
        ['change-password', 5, { currentPassword: 'x', newPassword: 'A long new passw0rd!' }]
    ])('of %s are %i for each address', async (operation, limit, body) => {
        const attempt = (address: string) =>
            api.request(`/api/auth/${operation}`, {
                method: 'POST',
                body,
                cookie: admin.cookie,
                headers: { 'x-test-ip': address }
            });
        const statuses: number[] = [];
        for (let sent = 0; sent < limit; sent += 1) {
            statuses.push((await attempt('192.0.2.50')).status);
        }

        const rejected = await attempt('192.0.2.50');

        expect(statuses).not.toContain(429);
        expect(rejected.status).toBe(429);
        expect(await rejected.json()).toMatchObject({ error: { code: 'rate_limited' } });
        expect((await attempt('192.0.2.51')).status).not.toBe(429);
    });
});

describe('sign in failures', () => {
    it('reads the address that the proxy appended, not the ones of the visitor', async () => {
        const statuses: number[] = [];
        for (let index = 0; index < 7; index += 1) {
            const response = await api.request('/api/auth/sign-in/email', {
                method: 'POST',
                body: { email: admin.email, password: 'not the password' },
                headers: { 'x-test-ip': `198.51.100.${index}, 203.0.113.7` }
            });
            statuses.push(response.status);
        }

        expect(statuses.at(-1)).toBe(429);
    });

    it('never print personal data when the database fails', async () => {
        const own = await createTestApi();
        const spies = (['log', 'info', 'warn', 'error'] as const).map((name) =>
            vi.spyOn(console, name).mockImplementation(() => undefined)
        );
        try {
            await own.db.execute(sql`alter table users rename to users_broken`);
            const response = await own.signIn('private.person@example.com');

            const printed = JSON.stringify([spies.map((spy) => spy.mock.calls), own.logs]);
            expect(response.status).toBe(500);
            expect(await response.json()).toMatchObject({ error: { code: 'internal' } });
            expect(own.logs.length).toBeGreaterThan(0);
            expect(printed).not.toContain('private.person');
        } finally {
            for (const spy of spies) spy.mockRestore();
            await own.drop();
        }
    });

    it('exposes only the operations in use', async () => {
        const paths = ['get-session', 'list-sessions', 'update-user', 'sign-in/social', 'ok'];

        const statuses = await Promise.all(
            paths.map(async (path) => {
                const url = `/api/auth/${path}`;
                const post = { method: 'POST', body: {}, cookie: admin.cookie };
                const responses = [
                    await api.request(url, { cookie: admin.cookie }),
                    await api.request(url, post)
                ];
                return responses.map((response) => response.status);
            })
        );

        expect(statuses.flat().every((status) => status === 404)).toBe(true);
    });

    it('rejects a request from another origin', async () => {
        const response = await api.request('/api/auth/change-password', {
            method: 'POST',
            cookie: admin.cookie,
            body: { currentPassword: PASSWORD, newPassword: 'A long new passw0rd!' },
            headers: { origin: 'https://evil.example' }
        });

        expect(response.status).toBe(403);
    });
});

describe('session', () => {
    it('is required and describes the permissions of the role', async () => {
        const seller = await api.createUser('comercial');

        const anonymous = await me();
        const signedIn = await me(seller.cookie);

        expect(anonymous.status).toBe(401);
        expect(signedIn.headers.get('cache-control')).toBe('no-store');
        expect(await signedIn.json()).toMatchObject({
            role: 'comercial',
            permissions: expect.arrayContaining(['orders:read'])
        });
    });

    it('protects unknown paths under /admin', async () => {
        expect((await api.request('/api/v1/admin/unknown')).status).toBe(401);
    });

    it('rejects changes from another origin', async () => {
        const response = await api.request(`/api/v1/admin/users/${admin.id}/enable`, {
            method: 'POST',
            cookie: admin.cookie,
            headers: { origin: 'https://evil.example' }
        });

        expect(response.status).toBe(403);
    });

    it('lasts seven days and is extended only while it is used', async () => {
        const user = await api.createUser('user');
        const mine = eq(sessions.userId, user.id);
        const daysLeft = async () => {
            const [session] = await api.db.select().from(sessions).where(mine);
            return ((session?.expiresAt.getTime() ?? 0) - Date.now()) / DAY;
        };
        const age = (days: number) =>
            api.db
                .update(sessions)
                .set({ expiresAt: new Date(Date.now() + (7 - days) * DAY) })
                .where(mine);

        const initial = await daysLeft();
        await age(2);
        const used = await me(user.cookie);
        const extended = await daysLeft();
        await age(8);
        const late = await me(user.cookie);

        expect(initial).toBeCloseTo(7, 1);
        expect(used.status).toBe(200);
        expect(extended).toBeCloseTo(7, 1);
        expect(late.status).toBe(401);
    });

    it('and links are deleted only once they expire', async () => {
        const [old, current] = [await api.createUser('user'), await api.createUser('user')];
        const past = new Date(Date.now() - 1000);
        for (const { id: userId } of [old, current]) {
            const { auth, config, db } = api;
            await createPasswordLink({ db, auth, config, userId, hours: 1 });
        }
        await api.db.update(sessions).set({ expiresAt: past }).where(eq(sessions.userId, old.id));
        await api.db
            .update(verifications)
            .set({ expiresAt: past })
            .where(eq(verifications.value, old.id));

        const deleted = await deleteExpiredAccess({ db: api.db });
        const again = await deleteExpiredAccess({ db: api.db });

        const links = await api.db.select().from(verifications);
        expect(deleted.sessions).toBeGreaterThanOrEqual(1);
        expect(deleted.links).toBeGreaterThanOrEqual(1);
        expect(again).toEqual({ sessions: 0, links: 0 });
        expect(links.some(({ value }) => value === old.id)).toBe(false);
        expect(links.some(({ value }) => value === current.id)).toBe(true);
        expect((await me(current.cookie)).status).toBe(200);
    });

    it('ends with sign out', async () => {
        const user = await api.createUser('user');

        await api.request('/api/auth/sign-out', { method: 'POST', cookie: user.cookie, body: {} });

        expect((await me(user.cookie)).status).toBe(401);
    });
});

describe('invitations', () => {
    const invite = async (email: string) => {
        const response = await post('/users', { name: 'Persona', email, role: 'comercial' });
        return { status: response.status, body: (await response.json()) as UserInviteResponse };
    };

    it('let the user choose a password only once', async () => {
        const { status, body } = await invite('Invitada@Example.com');
        const token = tokenOf(body.invitationUrl);

        const before = await api.signIn('invitada@example.com');
        const weak = await setPassword(token, 'short');
        const chosen = await setPassword(token, 'A long new passw0rd!');
        const again = await setPassword(token, 'Another long passw0rd!');
        const after = await api.signIn('invitada@example.com', 'A long new passw0rd!');

        expect(status).toBe(200);
        expect(body.user).toMatchObject({ status: 'invited', email: 'invitada@example.com' });
        expect(before.status).toBe(401);
        expect([weak.status, chosen.status, again.status]).toEqual([400, 200, 400]);
        expect(after.status).toBe(200);
        expect((await me(readCookies(after))).status).toBe(200);
    });

    it('reject a password that breaks any rule, and the link still works', async () => {
        const { body } = await invite('reglas@example.com');
        const token = tokenOf(body.invitationUrl);
        const answers: string[] = [];

        for (const wrong of ['Aa1!aaa', 'AAAAAA1!', 'aaaaaa1!', 'Aaaaaaa!', 'Aaaaaaa1']) {
            const response = await setPassword(token, wrong);
            answers.push(`${response.status} ${await response.text()}`);
        }
        const chosen = await setPassword(token, 'Aaaaaa1!');

        expect(answers).toHaveLength(5);
        for (const answer of answers.slice(1)) {
            expect(answer).toMatch(/^400 .*Must have lowercase, uppercase/);
        }
        expect(answers[0]).toMatch(/^400 /);
        expect(chosen.status).toBe(200);
    });

    it('never store nor log the token', async () => {
        const { body } = await invite('secreta@example.com');
        const token = tokenOf(body.invitationUrl) ?? 'missing';

        const stored = JSON.stringify([
            await api.db.select().from(verifications),
            await api.db.select().from(auditEvents),
            await api.db.select().from(emailOutbox)
        ]);

        expect(token.length).toBeGreaterThan(30);
        expect(stored).not.toContain(token);
        expect(api.logs.join()).not.toContain(token);
    });

    it('reject expired links and a repeated email', async () => {
        const { body } = await invite('vencida@example.com');
        const expired = await createPasswordLink({
            db: api.db,
            auth: api.auth,
            config: api.config,
            userId: body.user.id,
            hours: -1
        });

        const response = await setPassword(tokenOf(expired.url), 'A long new passw0rd!');
        const repeated = await invite('vencida@example.com');

        expect(response.status).toBe(400);
        expect(repeated.status).toBe(409);
    });

    it('stop working when another one replaces them', async () => {
        const { body } = await invite('reemplazada@example.com');
        const renewed = await post(`/users/${body.user.id}/invitation`);
        const next = (await renewed.json()) as UserInviteResponse;

        const chosen = await setPassword(tokenOf(next.invitationUrl), 'A long new passw0rd!');
        const old = await setPassword(tokenOf(body.invitationUrl), 'Passw0rd of a stranger!');

        expect([chosen.status, old.status]).toEqual([200, 400]);
    });

    it('stop working when the user is disabled', async () => {
        const { body } = await invite('cancelada@example.com');
        await post(`/users/${body.user.id}/disable`);

        const response = await setPassword(tokenOf(body.invitationUrl), 'A long new passw0rd!');

        expect(response.status).toBe(400);
    });

    it('survive a recovery request made by anybody', async () => {
        const { body } = await invite('pendiente@example.com');
        await api.request('/api/auth/request-password-reset', {
            method: 'POST',
            body: { email: 'pendiente@example.com' }
        });

        const response = await setPassword(tokenOf(body.invitationUrl), 'A long new passw0rd!');

        expect(response.status).toBe(200);
    });

    it('can be renewed only while they are pending', async () => {
        const { body } = await invite('renovada@example.com');

        const renewed = await post(`/users/${body.user.id}/invitation`);
        const active = await post(`/users/${admin.id}/invitation`);

        expect([renewed.status, active.status]).toEqual([200, 409]);
    });
});

describe('password recovery', () => {
    it('lets an administrator share a link with an active user, only once', async () => {
        const user = await api.createUser('comercial');
        const path = `/users/${user.id}/password-link`;

        const denied = await post(path, undefined, user.cookie);
        const response = await post(path);
        const { passwordUrl } = (await response.json()) as UserPasswordLinkResponse;
        const token = tokenOf(passwordUrl) ?? 'missing';
        const current = await api.signIn(user.email);
        const chosen = await setPassword(token, 'A long new passw0rd!');
        const again = await setPassword(token, 'Another long passw0rd!');
        const events = await api.db
            .select()
            .from(auditEvents)
            .where(eq(auditEvents.entityId, user.id));

        expect([denied.status, response.status, current.status]).toEqual([403, 200, 200]);
        expect([chosen.status, again.status]).toEqual([200, 400]);
        expect((await me(user.cookie)).status).toBe(401);
        expect(events.some((event) => event.actorId === admin.id)).toBe(true);
        expect(JSON.stringify(events) + api.logs.join()).not.toContain(token);
    });

    it('shares no link for users who are invited or disabled', async () => {
        const invited = await post('/users', {
            name: 'Persona',
            email: 'sin-clave@example.com',
            role: 'user'
        });
        const { user } = (await invited.json()) as UserInviteResponse;
        const disabled = await api.createUser('user');
        await post(`/users/${disabled.id}/disable`);

        const answers = await Promise.all(
            [user.id, disabled.id, crypto.randomUUID()].map((id) =>
                post(`/users/${id}/password-link`)
            )
        );

        expect(answers.map(({ status }) => status)).toEqual([409, 409, 404]);
    });

    it('queues one email and gives the same answer for unknown addresses', async () => {
        const user = await api.createUser('user');
        const ask = (email: string) =>
            api.request('/api/auth/request-password-reset', { method: 'POST', body: { email } });

        const known = await ask(user.email);
        await ask(user.email);
        const unknown = await ask('nobody@example.com');

        const queued = await api.db
            .select()
            .from(emailOutbox)
            .where(eq(emailOutbox.recipient, user.email));
        expect(await known.json()).toEqual(await unknown.json());
        expect(queued).toHaveLength(1);
        expect(queued[0]?.payload).toEqual({ userId: user.id });
    });

    it('closes the open sessions when the password changes', async () => {
        const user = await api.createUser('user');
        const { url } = await createPasswordLink({
            db: api.db,
            auth: api.auth,
            config: api.config,
            userId: user.id,
            hours: 1
        });

        const response = await setPassword(tokenOf(url), 'A long new passw0rd!');

        expect(response.status).toBe(200);
        expect((await me(user.cookie)).status).toBe(401);
        expect((await api.signIn(user.email)).status).toBe(401);
    });
});

describe('password change', () => {
    it('closes the other sessions, cancels the links and leaves a trace', async () => {
        const user = await api.createUser('user');
        const other = readCookies(await api.signIn(user.email));
        const { url } = await createPasswordLink({
            db: api.db,
            auth: api.auth,
            config: api.config,
            userId: user.id,
            hours: 1
        });

        const response = await api.request('/api/auth/change-password', {
            method: 'POST',
            cookie: user.cookie,
            body: { currentPassword: PASSWORD, newPassword: 'A long new passw0rd!' }
        });

        const events = await api.db
            .select()
            .from(auditEvents)
            .where(eq(auditEvents.entityId, user.id));
        expect(response.status).toBe(200);
        expect((await me(other)).status).toBe(401);
        expect((await me(readCookies(response))).status).toBe(200);
        expect((await setPassword(tokenOf(url), 'Passw0rd of a stranger!')).status).toBe(400);
        expect(events).toMatchObject([{ actorId: user.id, action: 'update' }]);
    });

    it('rejects a new password that breaks the rules', async () => {
        const user = await api.createUser('comercial');

        const response = await api.request('/api/auth/change-password', {
            method: 'POST',
            cookie: user.cookie,
            body: { currentPassword: PASSWORD, newPassword: 'solo minusculas' }
        });

        expect(response.status).toBe(400);
        expect(await response.text()).toContain('Must have lowercase, uppercase');
        expect((await api.signIn(user.email)).status).toBe(200);
    });

    it('does nothing with a wrong current password', async () => {
        const user = await api.createUser('user');

        const response = await api.request('/api/auth/change-password', {
            method: 'POST',
            cookie: user.cookie,
            body: { currentPassword: 'not the password', newPassword: 'A long new passw0rd!' }
        });

        expect(response.status).toBe(400);
        expect(
            await api.db.select().from(auditEvents).where(eq(auditEvents.entityId, user.id))
        ).toHaveLength(0);
    });
});

describe('user administration', () => {
    it('rejects a body with another content type', async () => {
        const response = await api.request('/api/v1/admin/users', {
            method: 'POST',
            cookie: admin.cookie,
            body: { name: 'X', email: 'x@example.com', role: 'user' },
            headers: { 'content-type': 'text/plain' }
        });

        expect(response.status).toBe(400);
    });

    it('answers the same to a disabled user with the right and the wrong password', async () => {
        const user = await api.createUser('user');
        await post(`/users/${user.id}/disable`);

        const right = await api.signIn(user.email);
        const wrong = await api.signIn(user.email, 'not the password');

        expect([right.status, wrong.status]).toEqual([401, 401]);
        expect(await right.json()).toEqual(await wrong.json());
    });

    it('is reserved for administrators', async () => {
        const user = await api.createUser('user');
        const body = { name: 'X', email: 'x@example.com', role: 'admin' };

        const list = await api.request('/api/v1/admin/users', { cookie: user.cookie });
        const invitation = await post('/users', body, user.cookie);

        expect([list.status, invitation.status]).toEqual([403, 403]);
    });

    it('closes the sessions of a disabled user and prevents new ones', async () => {
        const user = await api.createUser('comercial');

        const disabled = await post(`/users/${user.id}/disable`);

        expect(await disabled.json()).toMatchObject({ status: 'disabled' });
        expect((await me(user.cookie)).status).toBe(401);
        expect((await api.signIn(user.email)).status).toBeGreaterThanOrEqual(400);
        expect(
            await api.db.select().from(sessions).where(eq(sessions.userId, user.id))
        ).toHaveLength(0);

        await post(`/users/${user.id}/enable`);
        expect((await api.signIn(user.email)).status).toBe(200);
    });

    it('applies a new role to the open session and records it', async () => {
        const user = await api.createUser('user');

        await api.request(`/api/v1/admin/users/${user.id}/role`, {
            method: 'PATCH',
            cookie: admin.cookie,
            body: { role: 'comercial' }
        });

        const events = await api.db
            .select()
            .from(auditEvents)
            .where(eq(auditEvents.entityId, user.id));
        expect(await (await me(user.cookie)).json()).toMatchObject({ role: 'comercial' });
        expect(events).toMatchObject([
            { actorId: admin.id, changes: { role: { from: 'user', to: 'comercial' } } }
        ]);
    });

    it('always keeps one active administrator, even with simultaneous changes', async () => {
        const own = await createTestApi();
        try {
            const [first, second] = [await own.createUser('admin'), await own.createUser('admin')];
            const demote = (id: string, cookie: string) =>
                own.request(`/api/v1/admin/users/${id}/role`, {
                    method: 'PATCH',
                    cookie,
                    body: { role: 'user' }
                });

            const results = await Promise.all([
                demote(second.id, first.cookie),
                demote(first.id, second.cookie)
            ]);

            expect(results.map((result) => result.status).sort()).toEqual([200, 409]);
        } finally {
            await own.drop();
        }
    });
});

describe('first administrator', () => {
    it('is created only once and can sign in', async () => {
        const own = await createTestApi();
        try {
            const create = (email: string, password = PASSWORD) =>
                createFirstAdmin({ services: own.services, name: 'Primera', email, password });

            await expect(create('first@example.com', 'short')).rejects.toThrow('contraseña');
            await expect(create('first@example.com', 'solo minusculas')).rejects.toThrow('reglas');
            await create('First@example.com');
            await expect(create('second@example.com')).rejects.toThrow('already');

            expect((await own.signIn('first@example.com')).status).toBe(200);
        } finally {
            await own.drop();
        }
    });
});
