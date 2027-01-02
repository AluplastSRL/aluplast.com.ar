import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

// Servers inherit the same network block as the tests: only local hosts are reachable.
const register = fileURLToPath(import.meta.resolve('@repo/testing/register'));
const { DATABASE_URL, E2E_ADMIN_EMAIL, E2E_AUTH_SECRET, E2E_MEDIA_DIRECTORY } = process.env;
if (!DATABASE_URL || !E2E_ADMIN_EMAIL || !E2E_AUTH_SECRET || !E2E_MEDIA_DIRECTORY) {
    throw new Error('Run the tests with `pnpm test:e2e`: it prepares a temporary database');
}
const databaseUrl: string = DATABASE_URL;
const authSecret: string = E2E_AUTH_SECRET;
// Every browser and the site share one address, so the reads of the site use its key.
const siteKey = 'e2e-site-key-'.padEnd(32, '0');
const mediaDirectory: string = E2E_MEDIA_DIRECTORY;

/** Describes one application server started from its production build. */
function server({
    app,
    command,
    port,
    path = '/',
    variables = {}
}: {
    readonly app: string;
    readonly command: string;
    readonly port: number;
    readonly path?: string;
    readonly variables?: Readonly<Record<string, string>>;
}) {
    return {
        command,
        cwd: fileURLToPath(new URL(`../apps/${app}`, import.meta.url)),
        url: `http://127.0.0.1:${port}${path}`,
        reuseExistingServer: false,
        env: {
            HOST: '127.0.0.1',
            PORT: String(port),
            MEDIA_MODE: 'local',
            DATABASE_URL: databaseUrl,
            AUTH_SECRET: authSecret,
            API_URL: 'http://127.0.0.1:4324',
            ADMIN_URL: 'http://127.0.0.1:4323',
            SITE_KEY: siteKey,
            WEB_URL: 'http://127.0.0.1:4321',
            DESIGN_URL: 'http://127.0.0.1:4322',
            ASTRO_TELEMETRY_DISABLED: '1',
            NODE_OPTIONS: `--import ${register}`,
            ...variables
        }
    };
}

export default defineConfig({
    testDir: './tests',
    forbidOnly: Boolean(process.env.CI),
    reporter: 'list',
    projects: [
        // One sign-in for every test of the administrator: the API limits them per minute.
        { name: 'session', testMatch: 'session.setup.ts' },
        { name: 'tests', dependencies: ['session'] }
    ],
    webServer: [
        // Its home needs the API, which starts later.
        server({
            app: 'web',
            command: 'pnpm run start',
            port: 4321,
            path: '/health/',
            // The tests look at what they have just loaded.
            variables: { API_CACHE_SECONDS: '0', CLIENT_IP_HEADER: 'x-e2e-address' }
        }),
        server({ app: 'design', command: 'pnpm run start', port: 4322 }),
        server({ app: 'admin', command: 'pnpm run start', port: 4323 }),
        server({
            app: 'api',
            command: 'pnpm run start',
            port: 4324,
            path: '/health',
            // The local storage of files only exists outside production.
            variables: { NODE_ENV: 'development', MEDIA_DIRECTORY: mediaDirectory }
        })
    ]
});
