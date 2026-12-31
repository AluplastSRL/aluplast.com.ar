import { createHmac, timingSafeEqual } from 'node:crypto';

/** Uses of the signed tokens. A token of one use is not valid for another. */
export type TokenPurpose = 'preview' | 'upload';

interface SignedPayload {
    readonly purpose: TokenPurpose;
    readonly value: string;
    readonly expiresAt: number;
}

function sign({ secret, body }: { readonly secret: string; readonly body: string }): Buffer {
    return createHmac('sha256', secret).update(`aluplast-token:${body}`).digest();
}

/** Creates a token that anybody can read but nobody can alter. */
export function createSignedToken({
    secret,
    purpose,
    value,
    expiresAt
}: {
    readonly secret: string;
    readonly purpose: TokenPurpose;
    readonly value: string;
    readonly expiresAt: Date;
}): string {
    const payload: SignedPayload = { purpose, value, expiresAt: expiresAt.getTime() };
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return `${body}.${sign({ secret, body }).toString('base64url')}`;
}

/** Returns the signed value, or `null` if the token is altered, expired or of other use. */
export function readSignedToken({
    secret,
    purpose,
    token
}: {
    readonly secret: string;
    readonly purpose: TokenPurpose;
    readonly token: string;
}): string | null {
    const [body, signature, ...rest] = token.split('.');
    if (body === undefined || signature === undefined || rest.length > 0) return null;
    const received = Buffer.from(signature, 'base64url');
    const expected = sign({ secret, body });
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;
    // The signature proves that this API wrote the payload.
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString()) as SignedPayload;
    return payload.purpose === purpose && payload.expiresAt > Date.now() ? payload.value : null;
}
