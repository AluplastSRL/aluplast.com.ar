import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { accounts, users } from '@repo/db';
import { createTestDatabase } from '@repo/db/testing';
import { createLogger } from '@repo/logger';
import type { UserRole } from '@repo/schemas';
import { createApp } from '../src/app.ts';
import { createAuth } from '../src/auth/auth.ts';
import type { ApiConfig } from '../src/core/config.ts';

export const testConfig: ApiConfig = {
    apiUrl: 'http://localhost:4324',
    adminUrl: 'http://localhost:4323',
    siteUrls: { institutional: 'http://localhost:4321', design: 'http://localhost:4322' },
    authSecret: randomUUID() + randomUUID(),
    isProduction: false,
    // Each test can act as a different visitor, so the limits do not mix.
    clientIpHeader: 'x-test-ip',
    siteKey: null,
    orderRecipients: ['ventas@example.com'],
    mediaDirectory: '.media-test'
};

export const PASSWORD = 'Correct horse 1!';

interface RequestOptions {
    readonly method?: string;
    readonly body?: unknown;
    readonly cookie?: string;
    readonly headers?: Readonly<Record<string, string>>;
}

/** API over a temporary database, with helpers to act as each role. */
export async function createTestApi({
    config: overrides = {}
}: {
    readonly config?: Partial<ApiConfig>;
} = {}) {
    const mediaDirectory = mkdtempSync(path.join(tmpdir(), 'aluplast-media-'));
    const config = { ...testConfig, mediaDirectory, ...overrides };
    const database = await createTestDatabase();
    const { db } = database;
    const logs: string[] = [];
    const logger = createLogger({ level: 'debug', write: (line) => logs.push(line) });
    const auth = createAuth({ db, config, logger });
    const services = { db, auth, config, logger };
    const app = createApp({ checkDatabase: database.ping, services });
    let addresses = 0;

    /** Sends a request. Every one comes from a new address unless a header says otherwise. */
    const request = async (route: string, options: RequestOptions = {}): Promise<Response> => {
        const { method = 'GET', body, cookie, headers } = options;
        addresses += 1;
        return app.request(`${config.apiUrl}${route}`, {
            method,
            headers: {
                origin: config.adminUrl,
                'x-test-ip': `10.0.${addresses >> 8}.${addresses & 255}`,
                ...(body === undefined ? {} : { 'content-type': 'application/json' }),
                ...(cookie === undefined ? {} : { cookie }),
                ...headers
            },
            body: body === undefined ? undefined : JSON.stringify(body)
        });
    };

    const signIn = async (email: string, password = PASSWORD): Promise<Response> =>
        request('/api/auth/sign-in/email', { method: 'POST', body: { email, password } });

    /** Creates a user with password, signs in and returns the session cookie. */
    const createUser = async (role: UserRole) => {
        const email = `${role}-${randomUUID()}@example.com`;
        const [user] = await db
            .insert(users)
            .values({ name: `Prueba ${role}`, email, role })
            .returning();
        if (user === undefined) throw new Error('User not created');
        const { password } = await auth.$context;
        await db.insert(accounts).values({
            userId: user.id,
            accountId: user.id,
            providerId: 'credential',
            password: await password.hash(PASSWORD)
        });
        const cookie = readCookies(await signIn(email));
        return { ...user, cookie };
    };

    const drop = async (): Promise<void> => {
        rmSync(mediaDirectory, { recursive: true, force: true });
        await database.drop();
    };

    return {
        app,
        services,
        db,
        auth,
        config,
        logs,
        request,
        signIn,
        createUser,
        drop
    };
}

/** One-pixel PNG, valid for the upload checks. */
export const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64'
);

/** Client of the panel for one user: sends JSON, checks the status and reads the answer. */
export function createPanel({ api, cookie }: { readonly api: TestApi; readonly cookie: string }) {
    return async <T>(method: string, path: string, body?: unknown, status = 200): Promise<T> => {
        const response = await api.request(`/api/v1/admin${path}`, { method, body, cookie });
        const data = (await response.json()) as T;
        if (response.status !== status) {
            throw new Error(
                `${method} ${path}: ${response.status} ${JSON.stringify(data)} ${api.logs.at(-1)}`
            );
        }
        return data;
    };
}

export type Panel = ReturnType<typeof createPanel>;

export type TestApi = Awaited<ReturnType<typeof createTestApi>>;

/** Cookies set by a response, ready to be sent back. */
export function readCookies(response: Response): string {
    return response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(';')[0])
        .join('; ');
}
