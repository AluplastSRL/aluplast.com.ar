import { setTimeout as wait } from 'node:timers/promises';
import { errorResponseSchema, type MediaUploadTicket } from '@repo/schemas';
import type { z } from 'zod';

/** Rejected request. The message names the route and the fields, never what was sent. */
export class LoadApiError extends Error {
    override readonly name = 'LoadApiError';
    constructor(
        message: string,
        readonly status: number
    ) {
        super(message);
    }
}

export type FetchFn = (url: string, options: RequestInit) => Promise<Response>;

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** Client of the API with the session of an administrator, as the panel uses it. */
export interface LoadApi {
    /** Sends a request and checks that the answer has the documented shape. */
    readonly send: <TSchema extends z.ZodType>(input: {
        readonly method: Method;
        /** Path after `/api/v1`. */
        readonly path: string;
        readonly schema: TSchema;
        readonly body?: unknown;
    }) => Promise<z.infer<TSchema>>;
    /** Reads every page of a list. */
    readonly listAll: <TItem>(input: {
        readonly path: string;
        readonly schema: z.ZodType<{ readonly items: TItem[]; readonly total: number }>;
    }) => Promise<TItem[]>;
    /** The same, followed by what is in the trash. */
    readonly listWithTrash: LoadApi['listAll'];
    /** Sends an access operation, such as choosing a password. */
    readonly access: (input: { readonly path: string; readonly body: unknown }) => Promise<void>;
    readonly upload: (input: {
        readonly ticket: MediaUploadTicket['upload'];
        readonly bytes: Uint8Array<ArrayBuffer>;
        readonly mimeType: string;
    }) => Promise<void>;
}

const PAGE_SIZE = 100;
const MAX_ATTEMPTS = 5;
const TIMEOUT_MS = 60_000;

async function explain(response: Response, route: string): Promise<LoadApiError> {
    const text = await response.text();
    let detail = '';
    try {
        const { error } = errorResponseSchema.parse(JSON.parse(text));
        const fields = error.fields?.map(({ path, message }) => `${path}: ${message}`) ?? [];
        detail = [error.message, ...fields].join('; ');
    } catch {
        detail = 'respuesta sin el formato de error de la API';
    }
    return new LoadApiError(`${route}: ${response.status}, ${detail}`, response.status);
}

/** Signs in and returns the client. */
export async function createLoadApi({
    origin,
    email,
    password,
    fetchFn = fetch
}: {
    readonly origin: string;
    readonly email: string;
    readonly password: string;
    readonly fetchFn?: FetchFn;
}): Promise<LoadApi> {
    /** Sends a request, and again when the API asks to wait. */
    const attempt = async (url: string, options: RequestInit, route: string): Promise<Response> => {
        const timeout = options.body instanceof Blob || options.body instanceof FormData ? 5 : 1;
        for (let count = 1; ; count += 1) {
            const response = await fetchFn(url, {
                ...options,
                // A redirect could lead to another server.
                redirect: 'error',
                signal: AbortSignal.timeout(TIMEOUT_MS * timeout)
            });
            if (response.ok) return response;
            if (response.status !== 429 || count === MAX_ATTEMPTS) {
                throw await explain(response, route);
            }
            await response.body?.cancel();
            await wait((Number(response.headers.get('Retry-After')) || 5) * 1000);
        }
    };
    const request = (path: string, options: RequestInit): Promise<Response> =>
        attempt(`${origin}${path}`, options, `${options.method} ${path}`);
    const post = (path: string, body: unknown): Promise<Response> =>
        request(`/api/auth${path}`, {
            method: 'POST',
            // The access routes ask for an origin that the API trusts, and it trusts its own.
            headers: { 'content-type': 'application/json', origin },
            body: JSON.stringify(body)
        });
    const signedIn = await post('/sign-in/email', { email, password });
    const cookie = signedIn.headers
        .getSetCookie()
        .map((value) => value.split(';')[0])
        .join('; ');

    const send: LoadApi['send'] = async ({ method, path, schema, body }) => {
        const response = await request(`/api/v1${path}`, {
            method,
            headers: {
                cookie,
                ...(body === undefined ? {} : { 'content-type': 'application/json' })
            },
            body: body === undefined ? undefined : JSON.stringify(body)
        });
        const result = schema.safeParse(await response.json());
        if (!result.success) {
            const paths = result.error.issues.map((issue) => issue.path.join('.')).join(', ');
            throw new LoadApiError(
                `${method} ${path}: la respuesta no cumple su schema (${paths})`,
                response.status
            );
        }
        return result.data;
    };
    const listAll: LoadApi['listAll'] = async ({ path, schema }) => {
        type Item = z.infer<typeof schema>['items'][number];
        const items: Item[] = [];
        for (let page = 1; ; page += 1) {
            const query = `${path.includes('?') ? '&' : '?'}page=${page}&pageSize=${PAGE_SIZE}`;
            const result = await send({ method: 'GET', path: `${path}${query}`, schema });
            items.push(...result.items);
            if (result.items.length < PAGE_SIZE) return items;
        }
    };
    return {
        send,
        listAll,
        listWithTrash: async ({ path, schema }) => [
            ...(await listAll({ path, schema })),
            ...(await listAll({ path: `${path}?deleted=true`, schema }))
        ],
        access: async ({ path, body }) => {
            await post(path, body);
        },
        upload: async ({ ticket, bytes, mimeType }) => {
            const file = new Blob([bytes], { type: mimeType });
            const form = new FormData();
            for (const [name, value] of Object.entries(ticket.fields)) form.append(name, value);
            form.append('file', file);
            await attempt(
                ticket.url,
                { method: ticket.method, body: ticket.method === 'PUT' ? file : form },
                `${ticket.method} (archivo)`
            );
        }
    };
}
