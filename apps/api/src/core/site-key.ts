import { createHash, timingSafeEqual } from 'node:crypto';
import { SITE_KEY_HEADER } from '@repo/config';
import type { Logger } from '@repo/logger';
import type { Context } from 'hono';

const digest = (text: string): Buffer => createHash('sha256').update(text).digest();

/**
 * Tells whether one of the public sites asks for content. Every visit of a site comes from
 * the same address, so the site limits its visitors and the general limit does not count it.
 */
export function createSiteKeyCheck({
    siteKey,
    logger
}: {
    readonly siteKey: string | null;
    readonly logger: Logger;
}): (input: { readonly c: Context }) => boolean {
    const expected = siteKey === null ? null : digest(siteKey);
    let hasWarned = false;

    return ({ c }) => {
        const received = c.req.header(SITE_KEY_HEADER);
        if (received === undefined || c.req.method !== 'GET') return false;
        const isSite = expected !== null && timingSafeEqual(digest(received), expected);
        if (!isSite && !hasWarned) {
            // Once: anybody can send a wrong key, and the usual cause is a wrong setting.
            hasWarned = true;
            logger.warn({ message: 'A request has a wrong SITE_KEY: it counts for the limit' });
        }
        return isSite;
    };
}
