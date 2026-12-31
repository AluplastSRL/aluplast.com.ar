import { isIP } from 'node:net';
import { getConnInfo } from '@hono/node-server/conninfo';
import type { Context } from 'hono';

/** An IPv6 visitor controls a whole /64 network, so it counts as one address. */
function groupAddress(address: string): string {
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1];
    if (mapped !== undefined) return mapped;
    if (isIP(address) !== 6) return address;
    const [head = '', tail] = address.toLowerCase().split('%')[0]?.split('::') ?? [];
    const start = head === '' ? [] : head.split(':');
    const end = tail === undefined || tail === '' ? [] : tail.split(':');
    const zeros = tail === undefined ? 0 : 8 - start.length - end.length;
    const groups = [...start, ...Array<string>(Math.max(zeros, 0)).fill('0'), ...end];
    return `${groups
        .slice(0, 4)
        .map((group) => Number.parseInt(group, 16).toString(16))
        .join(':')}::`;
}

/**
 * Visitor address for the limits. Proxies append to the header, so only its last entry
 * comes from the trusted one: the previous ones are written by the visitor.
 */
export function resolveClientIp({
    c,
    header
}: {
    readonly c: Context;
    readonly header: string | null;
}): string {
    const forwarded = header === null ? undefined : c.req.header(header)?.split(',').at(-1)?.trim();
    if (forwarded !== undefined && isIP(forwarded) !== 0) return groupAddress(forwarded);
    try {
        const { address } = getConnInfo(c).remote;
        return address === undefined ? 'unknown' : groupAddress(address);
    } catch {
        // Requests without a socket, such as the ones of the tests.
        return 'unknown';
    }
}
