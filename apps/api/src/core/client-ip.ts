import { getConnInfo } from '@hono/node-server/conninfo';
import { groupAddress, readForwardedAddress } from '@repo/config';
import type { Context } from 'hono';

/** Visitor address for the limits: the one of the trusted header or the one of the socket. */
export function resolveClientIp({
    c,
    header
}: {
    readonly c: Context;
    readonly header: string | null;
}): string {
    const forwarded = header && readForwardedAddress({ value: c.req.header(header) });
    if (forwarded) return forwarded;
    try {
        const { address } = getConnInfo(c).remote;
        return address === undefined ? 'unknown' : groupAddress({ address });
    } catch {
        // Requests without a socket, such as the ones of the tests.
        return 'unknown';
    }
}
