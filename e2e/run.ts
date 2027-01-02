import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { accounts, emailOutbox, users } from '@repo/db';
import { createTestDatabase } from '@repo/db/testing';
import { createLogger } from '@repo/logger';
import { createAuth } from '../apps/api/src/auth/auth.ts';
import { createFirstAdmin } from '../apps/api/src/auth/first-admin.ts';
import { seedDatabase } from '../packages/db/src/seed.ts';

// Runs the browser tests over a temporary database with one user of each role and the
// fictional catalog. The development
// database is never modified.

// An interruption stops Playwright first, so the database can be dropped at the end.
let stop = (): void => undefined;
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());

/** Cookie of a response as Playwright saves it. */
function toCookie(header: string) {
    const pair = header.split(';')[0] ?? '';
    const end = pair.indexOf('=');
    return {
        name: pair.slice(0, end),
        value: pair.slice(end + 1),
        domain: '127.0.0.1',
        path: '/',
        expires: -1,
        httpOnly: true,
        secure: false,
        sameSite: 'Lax'
    };
}

const authSecret = `${randomUUID()}${randomUUID()}`;
const database = await createTestDatabase();
const mediaDirectory = await mkdtemp(join(tmpdir(), 'aluplast-e2e-'));
try {
    const { db, connectionString } = database;
    const admin = { email: 'admin@example.com', password: `Aa1!${randomUUID()}` };
    const auth = createAuth({
        db,
        logger: createLogger({ level: 'error' }),
        config: {
            apiUrl: 'http://127.0.0.1:4324',
            adminUrl: 'http://127.0.0.1:4323',
            siteUrls: { institutional: 'http://127.0.0.1:4321', design: 'http://127.0.0.1:4322' },
            authSecret,
            isProduction: false,
            clientIpHeader: null,
            siteKey: null,
            orderRecipients: [],
            mediaDirectory
        }
    });
    await createFirstAdmin({ services: { db, auth }, name: 'Administración de prueba', ...admin });
    await seedDatabase({ db });
    const seller = { email: 'comercial@example.com', password: `Aa1!${randomUUID()}` };
    const editor = { email: 'contenidos@example.com', password: `Aa1!${randomUUID()}` };
    const people = [
        { name: 'Comercial de prueba', role: 'comercial', ...seller },
        { name: 'Contenidos de prueba', role: 'user', ...editor }
    ] as const;
    const { password } = await auth.$context;
    for (const person of people) {
        const [user] = await db
            .insert(users)
            .values({ name: person.name, email: person.email, role: person.role })
            .returning({ id: users.id });
        if (user === undefined) throw new Error('The user was not created');
        await db.insert(accounts).values({
            userId: user.id,
            accountId: user.id,
            providerId: 'credential',
            password: await password.hash(person.password)
        });
        // The API limits the sign-ins per minute, so these sessions are created here.
        const response = await auth.api.signInEmail({
            body: { email: person.email, password: person.password },
            asResponse: true
        });
        await writeFile(
            join(mediaDirectory, `${person.role}-session.json`),
            JSON.stringify({ origins: [], cookies: response.headers.getSetCookie().map(toCookie) })
        );
    }
    await db.insert(emailOutbox).values({
        kind: 'order_copy',
        recipient: 'cliente-fallido@example.com',
        payload: {},
        dedupeKey: 'e2e-failed',
        status: 'failed',
        attempts: 6,
        lastError: 'Error'
    });
    const tests = spawn('playwright', ['test', ...process.argv.slice(2)], {
        stdio: 'inherit',
        env: {
            ...process.env,
            DATABASE_URL: connectionString,
            E2E_AUTH_SECRET: authSecret,
            E2E_MEDIA_DIRECTORY: mediaDirectory,
            E2E_ADMIN_EMAIL: admin.email,
            E2E_ADMIN_PASSWORD: admin.password,
            E2E_SELLER_EMAIL: seller.email,
            E2E_SELLER_PASSWORD: seller.password
        }
    });
    stop = () => void tests.kill('SIGINT');
    process.exitCode = await new Promise<number>((resolve, reject) => {
        tests.once('error', reject);
        tests.once('exit', (code) => resolve(code ?? 1));
    });
} finally {
    await rm(mediaDirectory, { recursive: true, force: true });
    await database.drop();
}
