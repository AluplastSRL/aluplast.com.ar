const TIMEOUT_MS = 20_000;

/** Key that identifies one sending. A page without `https` has no `randomUUID`. */
export function newKey(): string {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
    bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
    const text = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    return text.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

/** Sends data to the API. Without an answer, the status is `null`. */
export async function postJson({
    url,
    data
}: {
    readonly url: string;
    readonly data: object;
}): Promise<{ readonly status: number | null; readonly body: unknown }> {
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(data),
            signal: AbortSignal.timeout(TIMEOUT_MS)
        });
        return { status: response.status, body: await response.json().catch(() => null) };
    } catch {
        return { status: null, body: null };
    }
}
