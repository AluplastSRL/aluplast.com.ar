import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createTestDatabase } from '@repo/db/testing';
import { createLogger } from '@repo/logger';
import { createAuth } from '../apps/api/src/auth/auth.ts';
import { createFirstAdmin } from '../apps/api/src/auth/first-admin.ts';
import { seedDatabase } from '../packages/db/src/seed.ts';

// Runs the browser tests over a temporary database with one administrator
// and the fictional catalog. The development
// database is never modified.

// An interruption stops Playwright first, so the database can be dropped at the end.
let stop = (): void => undefined;
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());

const database = await createTestDatabase();
try {
    const { db, connectionString } = database;
    const admin = { email: 'admin@example.com', password: randomUUID() };
    const auth = createAuth({
        db,
        logger: createLogger({ level: 'error' }),
        config: {
            apiUrl: 'http://127.0.0.1:4324',
            adminUrl: 'http://127.0.0.1:4323',
            siteUrls: { institutional: 'http://127.0.0.1:4321', design: 'http://127.0.0.1:4322' },
            authSecret: `${randomUUID()}${randomUUID()}`,
            isProduction: false,
            clientIpHeader: null,
            orderRecipients: [],
            mediaDirectory: '.media-test'
        }
    });
    await createFirstAdmin({ services: { db, auth }, name: 'Administración de prueba', ...admin });
    await seedDatabase({ db });
    const tests = spawn('playwright', ['test', ...process.argv.slice(2)], {
        stdio: 'inherit',
        env: {
            ...process.env,
            DATABASE_URL: connectionString,
            E2E_ADMIN_EMAIL: admin.email,
            E2E_ADMIN_PASSWORD: admin.password
        }
    });
    stop = () => void tests.kill('SIGINT');
    process.exitCode = await new Promise<number>((resolve, reject) => {
        tests.once('error', reject);
        tests.once('exit', (code) => resolve(code ?? 1));
    });
} finally {
    await database.drop();
}
