import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from './context.ts';
import { ApiError } from './errors.ts';

const MAX_TRACKED = 10_000;

/**
 * Limits the requests of each address in a fixed window. The counters live in memory:
 * they assume a single API process and restart with it.
 */
export function rateLimit({
    limit,
    windowMs,
    now = Date.now
}: {
    readonly limit: number;
    readonly windowMs: number;
    readonly now?: () => number;
}): MiddlewareHandler<AppEnv> {
    const windows = new Map<string, { count: number; resetsAt: number }>();

    return async (c, next) => {
        const time = now();
        if (windows.size >= MAX_TRACKED) {
            for (const [key, entry] of windows) if (entry.resetsAt <= time) windows.delete(key);
            // Still full: forget the oldest one, so memory never grows without limit.
            const oldest = windows.keys().next();
            if (windows.size >= MAX_TRACKED && !oldest.done) windows.delete(oldest.value);
        }
        const key = c.get('clientIp');
        const current = windows.get(key);
        const entry =
            current === undefined || current.resetsAt <= time
                ? { count: 0, resetsAt: time + windowMs }
                : current;
        entry.count += 1;
        windows.set(key, entry);
        if (entry.count > limit) {
            c.header('Retry-After', String(Math.ceil((entry.resetsAt - time) / 1000)));
            throw new ApiError({ code: 'rate_limited', message: 'Too many requests' });
        }
        await next();
    };
}
