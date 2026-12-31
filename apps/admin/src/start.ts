import { createMiddleware, createStart } from '@tanstack/react-start';

const SECURITY_HEADERS = {
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store'
} as const;

/** Headers of every page: the panel is never shown inside another site nor cached. */
const securityHeaders = createMiddleware().server(async ({ next }) => {
    const result = await next();
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
        result.response.headers.set(name, value);
    }
    return result;
});

export const startInstance = createStart(() => ({ requestMiddleware: [securityHeaders] }));
