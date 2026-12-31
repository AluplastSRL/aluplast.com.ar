import { errorResponseSchema } from '@repo/schemas';
import type { z } from 'zod';
import { ApiRequestError } from './api-error.ts';
import { getApiUrl } from './api-url.ts';

/** Longest wait for an answer. A file with many orders takes longer to be written. */
const TIMEOUT_MS = 30_000;
const DOWNLOAD_TIMEOUT_MS = 120_000;

type QueryValue = string | number | boolean | undefined;

interface RequestOptions {
    readonly path: string;
    readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    readonly query?: Readonly<Record<string, QueryValue>>;
    readonly body?: unknown;
    readonly signal?: AbortSignal;
    readonly timeoutMs?: number;
}

/** Reads an answer that should be JSON, or `null` if it is not. */
async function readJson(response: Response): Promise<unknown> {
    const text = await response.text();
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

/**
 * Sends a request with the session cookie and reads its whole answer with `read`. Every
 * failure is an `ApiRequestError`.
 */
async function send<TBody>({
    path,
    method = 'GET',
    query = {},
    body,
    signal,
    timeoutMs = TIMEOUT_MS,
    read
}: RequestOptions & { readonly read: (response: Response) => Promise<TBody> }): Promise<TBody> {
    const timeout = AbortSignal.timeout(timeoutMs);
    const explain = (error: unknown): never => {
        // A cancelled request is not a failure to show.
        if (signal?.aborted) throw error;
        throw timeout.aborted
            ? new ApiRequestError({ code: 'timeout', message: 'The API took too long' })
            : new ApiRequestError({ code: 'network', message: 'The API did not answer' });
    };
    const url = new URL(path, getApiUrl());
    for (const [name, value] of Object.entries(query)) {
        if (value !== undefined && value !== '') url.searchParams.set(name, String(value));
    }
    const response = await fetch(url, {
        method,
        credentials: 'include',
        signal: signal === undefined ? timeout : AbortSignal.any([signal, timeout]),
        ...(body === undefined
            ? {}
            : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    }).catch(explain);
    // The answer can also be cut while it arrives.
    if (response.ok) return read(response).catch(explain);
    const failure = errorResponseSchema.safeParse(await readJson(response).catch(explain));
    throw new ApiRequestError(
        failure.success
            ? failure.data.error
            : { code: 'internal', message: `Unexpected status ${response.status}` }
    );
}

/** Sends a request to the API and validates its answer. */
export async function apiRequest<TSchema extends z.ZodType>({
    schema,
    ...options
}: RequestOptions & { readonly schema: TSchema }): Promise<z.output<TSchema>> {
    const result = schema.safeParse(await send({ ...options, read: readJson }));
    if (!result.success) {
        const paths = result.error.issues.map((issue) => issue.path.join('.'));
        throw new ApiRequestError({
            code: 'invalid_response',
            message: `Unexpected answer in ${options.path}: ${paths.join(', ')}`
        });
    }
    return result.data;
}

/** Downloads a file made by the API and gives it to the browser to be saved. */
export async function downloadFile({
    fileName,
    ...options
}: Pick<RequestOptions, 'path' | 'query'> & { readonly fileName: string }): Promise<void> {
    const file = await send({
        ...options,
        timeoutMs: DOWNLOAD_TIMEOUT_MS,
        read: (response) => response.blob()
    });
    const address = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = address;
    link.download = fileName;
    link.click();
    // The browser reads the file after the click.
    setTimeout(() => URL.revokeObjectURL(address), 60_000);
}
