import { createVisitorLimit } from '@repo/config';
import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from './context.ts';
import { ApiError } from './errors.ts';

/**
 * Limits the requests of each visitor in a fixed window: by address, or by signed-in user
 * when several share one, as in an office.
 */
export function rateLimit({
    by = 'address',
    ...options
}: {
    readonly limit: number;
    readonly windowMs: number;
    /** `user` only works under `/admin`. */
    readonly by?: 'address' | 'user';
    readonly now?: () => number;
}): MiddlewareHandler<AppEnv> {
    const visitors = createVisitorLimit(options);

    return async (c, next) => {
        const wait = visitors.count({
            key: by === 'user' ? c.get('actor').id : c.get('clientIp')
        });
        if (wait !== null) {
            c.header('Retry-After', String(wait));
            throw new ApiError({ code: 'rate_limited', message: 'Too many requests' });
        }
        await next();
    };
}
