import { applyDevelopmentEnv } from './dev-env.ts';

// Development entry point: it is not part of the production bundle.
applyDevelopmentEnv();

await import('./server.ts');
