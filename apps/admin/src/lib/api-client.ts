import { errorResponseSchema } from '@repo/schemas';
import type { z } from 'zod';
import { ApiRequestError } from './api-error.ts';
import { getApiUrl } from './api-url.ts';

type QueryValue = string | number | boolean | undefined;

/**
 * Sends a request to the API with the session cookie and validates the answer. Every
 * failure is an `ApiRequestError`.
 */
export async function apiRequest<TSchema extends z.ZodType>({
    path,
    schema,
    method = 'GET',
    query = {},
    body,
    signal
}: {
    readonly path: string;
    readonly schema: TSchema;
    readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    readonly query?: Readonly<Record<string, QueryValue>>;
    readonly body?: unknown;
    readonly signal?: AbortSignal;
}): Promise<z.output<TSchema>> {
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
    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
        const failure = errorResponseSchema.safeParse(data);
        throw new ApiRequestError(
            failure.success
                ? failure.data.error
                : { code: 'internal', message: `Unexpected status ${response.status}` }
        );
    }
    const result = schema.safeParse(data);
    if (!result.success) {
        const paths = result.error.issues.map((issue) => issue.path.join('.'));
        throw new ApiRequestError({
            code: 'invalid_response',
            message: `Unexpected answer in ${path}: ${paths.join(', ')}`
        });
    }
    return result.data;
}
