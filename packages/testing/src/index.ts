import { fileURLToPath } from 'node:url';

export { isLocalHost } from './network-block.ts';

/** Vitest options shared by the workspaces: non-local network access is rejected. */
export const sharedTestConfig: { setupFiles: string[] } = {
    setupFiles: [fileURLToPath(new URL('./register.ts', import.meta.url))]
};
