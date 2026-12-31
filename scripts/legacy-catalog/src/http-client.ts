/** Raised when the site refuses automated access: the whole run must stop. */
export class BlockedError extends Error {
    override readonly name = 'BlockedError';
}

/** Raised when a URL could not be fetched after every retry. */
export class FetchFailedError extends Error {
    override readonly name = 'FetchFailedError';
    constructor(
        message: string,
        readonly attempts: number,
        readonly httpStatus: number | null
    ) {
        super(message);
    }
}

/** Result of a request, with redirects left unfollowed. */
export interface HttpResult {
    readonly status: number;
    readonly body: string;
    readonly location: string | null;
}

/** Dependencies and limits of the client. */
export interface HttpClientOptions {
    readonly origin: string;
    readonly minIntervalMs: number;
    readonly maxAttempts?: number;
    readonly timeoutMs?: number;
    readonly backoffMs?: number;
    readonly fetchFn?: typeof fetch;
    readonly sleep?: (ms: number) => Promise<void>;
    readonly now?: () => number;
}

/** Read-only client for the legacy site. */
export interface HttpClient {
    readonly get: (input: { readonly url: string }) => Promise<HttpResult>;
    /** Content of a file, or `null` when the site does not have it. */
    readonly download: (input: { readonly url: string }) => Promise<Uint8Array | null>;
}

const USER_AGENT = 'legacy-catalog-inventory/1.0 (read-only)';
const MAX_RETRY_AFTER_MS = 120_000;

const defaultSleep = (ms: number): Promise<void> =>
    new Promise((resolve) => {
        setTimeout(resolve, ms);
    });

const retryDelay = (input: {
    readonly header: string | null;
    readonly attempt: number;
    readonly backoffMs: number;
}): number => {
    const seconds = Number(input.header);
    if (input.header !== null && Number.isFinite(seconds)) {
        return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
    }
    return input.backoffMs * 2 ** (input.attempt - 1);
};

/**
 * Creates a GET-only client limited to one origin. Request starts are spaced
 * globally, 429 and 5xx responses back off, and 401/403 or a challenge abort
 * the run instead of being worked around.
 */
export const createHttpClient = (options: HttpClientOptions): HttpClient => {
    const {
        origin,
        minIntervalMs,
        maxAttempts = 4,
        timeoutMs = 30_000,
        backoffMs = 2_000
    } = options;
    const fetchFn = options.fetchFn ?? fetch;
    const sleep = options.sleep ?? defaultSleep;
    const now = options.now ?? Date.now;
    let nextSlot = 0;

    const waitForSlot = async (): Promise<void> => {
        const current = now();
        const slot = Math.max(current, nextSlot);
        nextSlot = slot + minIntervalMs;
        if (slot > current) {
            await sleep(slot - current);
        }
    };

    const request = async <T>(
        url: string,
        read: (response: Response) => Promise<T>
    ): Promise<T> => {
        if (new URL(url).origin !== origin) {
            throw new Error(`Refusing to request outside ${origin}: ${url}`);
        }
        let lastMessage = 'unknown error';
        let lastStatus: number | null = null;
        for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
            await waitForSlot();
            let retryAfter: string | null = null;
            try {
                const response = await fetchFn(url, {
                    method: 'GET',
                    redirect: 'manual',
                    headers: { 'user-agent': USER_AGENT },
                    signal: AbortSignal.timeout(timeoutMs)
                });
                const challenged = response.headers.get('cf-mitigated') === 'challenge';
                if (response.status === 401 || response.status === 403 || challenged) {
                    throw new BlockedError(`Access refused (${response.status}) at ${url}`);
                }
                if (response.status !== 429 && response.status < 500) {
                    return await read(response);
                }
                lastStatus = response.status;
                lastMessage = `HTTP ${response.status}`;
                retryAfter = response.headers.get('retry-after');
            } catch (error) {
                if (error instanceof BlockedError) {
                    throw error;
                }
                lastStatus = null;
                lastMessage = error instanceof Error ? error.message : String(error);
            }
            if (attempt < maxAttempts) {
                await sleep(retryDelay({ header: retryAfter, attempt, backoffMs }));
            }
        }
        throw new FetchFailedError(lastMessage, maxAttempts, lastStatus);
    };

    return {
        get: ({ url }) =>
            request(url, async (response) => ({
                status: response.status,
                body: await response.text(),
                location: response.headers.get('location')
            })),
        download: ({ url }) =>
            request(url, async (response) =>
                response.ok ? new Uint8Array(await response.arrayBuffer()) : null
            )
    };
};
