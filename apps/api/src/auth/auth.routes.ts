import type { ErrorCode } from '@repo/schemas';
import { APIError } from 'better-auth/api';
import type { AppServices } from '../core/context.ts';
import { ApiError } from '../core/errors.ts';
import { createRouter } from '../core/router.ts';
import { AUTH_PATH, RESOLVED_IP_HEADER } from './auth.ts';
import { requireSession } from './middleware.ts';

/** The only operations of Better Auth reachable from outside. */
const PUBLIC_OPERATIONS = [
    '/sign-in/email',
    '/sign-out',
    '/request-password-reset',
    '/reset-password'
] as const;

const CODE_BY_STATUS: Readonly<Record<number, ErrorCode>> = {
    400: 'validation_failed',
    401: 'unauthenticated',
    403: 'forbidden',
    404: 'not_found',
    429: 'rate_limited'
};

/** Rewrites a failure with the common format. */
async function toApiError({ response }: { readonly response: Response }): Promise<ApiError> {
    const code = CODE_BY_STATUS[response.status] ?? 'internal';
    // The same text for every reason: it must not reveal whether an account exists.
    if (code === 'unauthenticated') {
        return new ApiError({ code, message: 'The credentials are not valid' });
    }
    if (code !== 'validation_failed') return new ApiError({ code, message: 'Request rejected' });
    const body: unknown = await response.json().catch(() => null);
    const hasMessage = typeof body === 'object' && body !== null && 'message' in body;
    return new ApiError({ code, message: hasMessage ? String(body.message) : 'Invalid request' });
}

/** Sign in, sign out and passwords. Session tokens travel only in the cookie. */
export function createAuthRoutes({ services: { auth } }: { readonly services: AppServices }) {
    const router = createRouter();
    const changePassword = `${AUTH_PATH}/change-password`;

    // It also rejects a session that a disabled user could still have.
    router.use(changePassword, requireSession({ auth }));
    router.on(
        'POST',
        [...PUBLIC_OPERATIONS.map((operation) => `${AUTH_PATH}${operation}`), changePassword],
        async (c) => {
            // The header sent by the client is always replaced, so it cannot be forged.
            const headers = new Headers(c.req.raw.headers);
            headers.set(RESOLVED_IP_HEADER, c.get('clientIp'));
            const response = await auth
                .handler(new Request(c.req.raw, { headers }))
                .catch((error: unknown) => {
                    // An unexpected failure continues to the general handler of the API.
                    if (!(error instanceof APIError)) throw error;
                    return Response.json(error.body ?? null, { status: error.statusCode });
                });
            const retryAfter = response.headers.get('x-retry-after');
            if (retryAfter !== null) c.header('Retry-After', retryAfter);
            if (!response.ok) throw await toApiError({ response });
            for (const cookie of response.headers.getSetCookie()) {
                c.header('Set-Cookie', cookie, { append: true });
            }
            c.header('Cache-Control', 'no-store');
            return c.json({ done: true }, 200);
        }
    );
    return router;
}
