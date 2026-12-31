import { createMiddleware, createStart } from '@tanstack/react-start';
import { getApiUrl } from './lib/api-url.ts';
import { contentPolicy } from './lib/content-policy.ts';

const SECURITY_HEADERS = {
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store'
} as const;

/**
 * Headers of every page: the panel is never shown inside another site nor cached, and it only
 * runs its own code. The router gives the nonce to the scripts that it writes in the page.
 */
const securityHeaders = createMiddleware().server(async ({ next }) => {
    const nonce = crypto.randomUUID();
    const result = await next({ context: { nonce } });
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
        result.response.headers.set(name, value);
    }
    // The development server adds scripts of its own, without a nonce.
    if (!import.meta.env.DEV) {
        const policy = contentPolicy({ nonce, apiUrl: getApiUrl() });
        result.response.headers.set('Content-Security-Policy', policy);
    }
    return result;
});

export const startInstance = createStart(() => ({ requestMiddleware: [securityHeaders] }));
