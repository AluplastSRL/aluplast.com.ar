import { readForwardedAddress, type VisitorLimit } from '@repo/config';

/**
 * Seconds that a visitor who asks for too many pages has to wait, or `null`. Without the
 * header of the proxy nobody is limited: all the visits would look like the same visitor.
 */
export function secondsToWait({
    request,
    header,
    visitors
}: {
    readonly request: Request;
    readonly header: string | null;
    readonly visitors: VisitorLimit;
}): number | null {
    const key = header && readForwardedAddress({ value: request.headers.get(header) });
    return key ? visitors.count({ key }) : null;
}
