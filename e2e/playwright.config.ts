import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

// Servers inherit the same network block as the tests: only local hosts are reachable.
const register = fileURLToPath(import.meta.resolve('@repo/testing/register'));
const DATABASE_URL =
    process.env.DATABASE_URL ?? 'postgres://aluplast:aluplast@127.0.0.1:5440/aluplast';

/** Describes one application server started from its production build. */
function server({
    app,
    command,
    port,
    path = '/'
}: {
    readonly app: string;
    readonly command: string;
    readonly port: number;
    readonly path?: string;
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
            DATABASE_URL,
            AUTH_SECRET: `${randomUUID()}${randomUUID()}`,
            API_URL: 'http://127.0.0.1:4324',
            ADMIN_URL: 'http://127.0.0.1:4323',
            WEB_URL: 'http://127.0.0.1:4321',
            DESIGN_URL: 'http://127.0.0.1:4322',
            ASTRO_TELEMETRY_DISABLED: '1',
            NODE_OPTIONS: `--import ${register}`
        }
    };
}

export default defineConfig({
    testDir: './tests',
    forbidOnly: Boolean(process.env.CI),
    reporter: 'list',
    webServer: [
        server({ app: 'web', command: 'pnpm run start', port: 4321 }),
        server({ app: 'design', command: 'pnpm run start', port: 4322 }),
        server({ app: 'admin', command: 'pnpm run start', port: 4323 }),
        server({ app: 'api', command: 'pnpm run start', port: 4324, path: '/health' })
    ]
});
