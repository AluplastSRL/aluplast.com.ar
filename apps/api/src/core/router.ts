import { createRoute, OpenAPIHono, type RouteConfig, z } from '@hono/zod-openapi';
import { errorResponseSchema, type Permission } from '@repo/schemas';
import type { MiddlewareHandler } from 'hono';
import { requirePermission } from '../auth/middleware.ts';
import type { AppEnv } from './context.ts';
import { invalidField, validationError } from './errors.ts';

export type AppRouter = OpenAPIHono<AppEnv>;

/** Creates a router whose validation errors follow the common error format. */
export function createRouter(): AppRouter {
    return new OpenAPIHono<AppEnv>({
        defaultHook: (result) => {
            if (!result.success) throw validationError({ issues: result.error.issues });
        }
    });
}

/** Rejects a body that the validator would skip because of its declared type. */
const requireJson: MiddlewareHandler<AppEnv> = async (c, next) => {
    const type = c.req.header('content-type')?.split(';')[0]?.trim().toLowerCase();
    if (type !== 'application/json') {
        throw invalidField({ path: '', message: 'The body must be application/json' });
    }
    await next();
};

/** Middleware for the body, only in the routes that have one. */
const bodyChecks = (request: RouteConfig['request']) => (request?.body ? [requireJson] : []);

/** Required JSON body of a route. */
export function jsonBody<TSchema extends z.ZodType>({ schema }: { readonly schema: TSchema }) {
    return { required: true, content: { 'application/json': { schema } } } as const;
}

const errorContent = { 'application/json': { schema: errorResponseSchema } };
const invalid = { 400: { description: 'Invalid request', content: errorContent } } as const;
const missing = { 404: { description: 'Not found', content: errorContent } } as const;
const adminErrors = {
    ...invalid,
    ...missing,
    401: { description: 'Not signed in', content: errorContent },
    403: { description: 'Permission denied', content: errorContent },
    409: { description: 'Conflict with the stored data', content: errorContent }
} as const;

interface RouteInput<TPath extends string, TRequest, TResponse> {
    readonly method: RouteConfig['method'];
    readonly path: TPath;
    readonly tag: string;
    readonly summary: string;
    readonly request?: TRequest;
    readonly response: TResponse;
}

const okResponse = <TResponse extends z.ZodType>(schema: TResponse) => ({
    200: { description: 'Successful', content: { 'application/json': { schema } } }
});

/** Defines a public route with its JSON response. */
export function publicRoute<
    TPath extends string,
    TResponse extends z.ZodType,
    TRequest extends RouteConfig['request'] = undefined
>({ tag, response, ...route }: RouteInput<TPath, TRequest, TResponse>) {
    return createRoute({
        ...route,
        request: route.request as TRequest,
        tags: [tag],
        middleware: bodyChecks(route.request),
        responses: { ...okResponse(response), ...invalid, ...missing }
    });
}

/**
 * Defines a panel route. The permission is mandatory: it is checked before validating
 * the request and it is published in the OpenAPI document as `x-permission`.
 */
export function adminRoute<
    TPath extends string,
    TResponse extends z.ZodType,
    TRequest extends RouteConfig['request'] = undefined
>({
    tag,
    response,
    permission,
    ...route
}: RouteInput<TPath, TRequest, TResponse> & { readonly permission: Permission | null }) {
    return createRoute({
        ...route,
        request: route.request as TRequest,
        tags: [tag],
        security: [{ session: [] }],
        middleware: [requirePermission({ permission }), ...bodyChecks(route.request)],
        'x-permission': permission ?? 'signed-in',
        responses: { ...okResponse(response), ...adminErrors }
    });
}

/** Defines a panel route that downloads a file of one type. */
export function adminFileRoute<
    TPath extends string,
    TQuery extends z.ZodObject,
    TType extends string
>({
    path,
    tag,
    summary,
    permission,
    query,
    type
}: {
    readonly path: TPath;
    readonly tag: string;
    readonly summary: string;
    readonly permission: Permission;
    readonly query: TQuery;
    readonly type: TType;
}) {
    return createRoute({
        method: 'get',
        path,
        summary,
        request: { query },
        tags: [tag],
        security: [{ session: [] }],
        middleware: [requirePermission({ permission })],
        'x-permission': permission,
        responses: {
            200: { description: 'Successful', content: { [type]: { schema: z.string() } } },
            ...adminErrors
        }
    });
}
