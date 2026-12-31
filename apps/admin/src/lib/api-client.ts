import { errorResponseSchema } from '@repo/schemas';
import type { z } from 'zod';
import { ApiRequestError } from './api-error.ts';
import { getApiUrl } from './api-url.ts';

type QueryValue = string | number | boolean | undefined;

interface RequestOptions {
    readonly path: string;
    readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    readonly query?: Readonly<Record<string, QueryValue>>;
    readonly body?: unknown;
    readonly signal?: AbortSignal;
}

/** Sends a request with the session cookie. Every failure is an `ApiRequestError`. */
async function send({
    path,
    method = 'GET',
    query = {},
    body,
    signal
}: RequestOptions): Promise<Response> {
    const url = new URL(path, getApiUrl());
    for (const [name, value] of Object.entries(query)) {
        if (value !== undefined && value !== '') url.searchParams.set(name, String(value));
    }
    const response = await fetch(url, {
        method,
        credentials: 'include',
        signal,
        ...(body === undefined
            ? {}
            : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    }).catch((error: unknown) => {
        // A cancelled request is not a failure to show.
        if (signal?.aborted) throw error;
        throw new ApiRequestError({ code: 'network', message: 'The API did not answer' });
    });
    if (response.ok) return response;
    const failure = errorResponseSchema.safeParse(await response.json().catch(() => null));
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
    const response = await send(options);
    const result = schema.safeParse(await response.json().catch(() => null));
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
    const response = await send(options);
    const address = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = address;
    link.download = fileName;
    link.click();
    // The browser reads the file after the click.
    setTimeout(() => URL.revokeObjectURL(address), 60_000);
}
