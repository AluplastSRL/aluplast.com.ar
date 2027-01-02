import { isIP } from 'node:net';

const MAX_TRACKED = 10_000;

/** An IPv6 visitor controls a whole /64 network, so it counts as one address. */
export function groupAddress({ address }: { readonly address: string }): string {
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
 * Address that the trusted proxy wrote in its header, or `null` if there is none. Proxies
 * append to it, so only the last entry is theirs: the visitor writes the previous ones.
 */
export function readForwardedAddress({
    value
}: {
    readonly value: string | null | undefined;
}): string | null {
    const address = value?.split(',').at(-1)?.trim() ?? '';
    return isIP(address) === 0 ? null : groupAddress({ address });
}

/** Counts the requests of each visitor. */
export interface VisitorLimit {
    /** Counts one request. Answers the seconds to wait if it exceeds the limit, or `null`. */
    readonly count: (input: { readonly key: string }) => number | null;
}

/**
 * Limits the requests of each key in a fixed window. The counters live in memory: they
 * assume a single process and restart with it.
 */
export function createVisitorLimit({
    limit,
    windowMs,
    now = Date.now
}: {
    readonly limit: number;
    readonly windowMs: number;
    readonly now?: () => number;
}): VisitorLimit {
    const windows = new Map<string, { count: number; resetsAt: number }>();

    return {
        count: ({ key }) => {
            const time = now();
            if (windows.size >= MAX_TRACKED) {
                for (const [known, entry] of windows) {
                    if (entry.resetsAt <= time) windows.delete(known);
                }
                // Still full: forget the oldest one, so memory never grows without limit.
                const oldest = windows.keys().next();
                if (windows.size >= MAX_TRACKED && !oldest.done) windows.delete(oldest.value);
            }
            const current = windows.get(key);
            const entry =
                current === undefined || current.resetsAt <= time
                    ? { count: 0, resetsAt: time + windowMs }
                    : current;
            entry.count += 1;
            windows.set(key, entry);
            return entry.count > limit ? Math.ceil((entry.resetsAt - time) / 1000) : null;
        }
    };
}
