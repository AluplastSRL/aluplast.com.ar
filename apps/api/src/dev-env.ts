import { randomBytes } from 'node:crypto';
import { loadLocalEnv } from '@repo/config';

/**
 * Loads the local file and fills what is missing with local values. Only for development
 * entry points: production must receive every variable explicitly.
 */
export function applyDevelopmentEnv(): void {
    loadLocalEnv({ directory: process.cwd() });
    const defaults = {
        NODE_ENV: 'development',
        DATABASE_URL: 'postgres://aluplast:aluplast@127.0.0.1:5440/aluplast',
        // Random on each start: sessions last until the API restarts.
        AUTH_SECRET: randomBytes(32).toString('hex'),
        API_URL: 'http://localhost:4324',
        ADMIN_URL: 'http://localhost:4323',
        WEB_URL: 'http://localhost:4321',
        DESIGN_URL: 'http://localhost:4322'
    };
    for (const [name, value] of Object.entries(defaults)) {
        process.env[name] ??= value;
    }
}
