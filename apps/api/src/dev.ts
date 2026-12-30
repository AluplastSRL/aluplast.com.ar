import { loadLocalEnv } from '@repo/config';

// Development entry point: it is not part of the production bundle.
loadLocalEnv({ directory: process.cwd() });
process.env.DATABASE_URL ??= 'postgres://aluplast:aluplast@127.0.0.1:5440/aluplast';

await import('./server.ts');
