import { randomUUID } from 'node:crypto';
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
    orderRecipients: ['ventas@example.com'],
    mediaDirectory: '.media-test'
};

export const PASSWORD = 'correct horse battery';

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
    const config = { ...testConfig, ...overrides };
    const database = await createTestDatabase();
    const { db } = database;
    const logs: string[] = [];
    const logger = createLogger({ level: 'debug', write: (line) => logs.push(line) });
    const auth = createAuth({ db, config, logger });
    const services = { db, auth, config, logger };
    const app = createApp({ checkDatabase: database.ping, services });
    let addresses = 0;

    /** Sends a request. Every one comes from a new address unless a header says otherwise. */
    const request = async (path: string, options: RequestOptions = {}): Promise<Response> => {
        const { method = 'GET', body, cookie, headers } = options;
        addresses += 1;
        return app.request(`${config.apiUrl}${path}`, {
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
        drop: database.drop
    };
}

export type TestApi = Awaited<ReturnType<typeof createTestApi>>;

/** Cookies set by a response, ready to be sent back. */
export function readCookies(response: Response): string {
    return response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(';')[0])
        .join('; ');
}
