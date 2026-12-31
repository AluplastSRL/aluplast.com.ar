import type { z } from '@hono/zod-openapi';
import type { Permission } from '@repo/schemas';
import type { AppRouter } from './router.ts';
import { adminRoute, jsonBody } from './router.ts';

/**
 * Registers a panel change that answers with the updated entity. The parameters and the
 * body are validated by their schemas; their types are recovered here, in one place.
 */
export function registerEdit<
    TParams extends z.ZodObject,
    TBody extends z.ZodType = z.ZodUndefined
>({
    router,
    params,
    body,
    run,
    ...route
}: {
    readonly router: AppRouter;
    readonly method: 'post' | 'patch' | 'put' | 'delete';
    readonly path: string;
    readonly tag: string;
    readonly summary: string;
    readonly permission: Permission;
    readonly params: TParams;
    readonly body?: TBody;
    readonly response: z.ZodType;
    readonly run: (input: {
        readonly actorId: string;
        readonly params: z.output<TParams>;
        readonly body: z.output<TBody>;
    }) => Promise<object>;
}): void {
    const request = {
        params: params as z.ZodObject,
        ...(body === undefined ? {} : { body: jsonBody({ schema: body as z.ZodType }) })
    };
    router.openapi(adminRoute({ ...route, request }), async (c) => {
        const valid = c.req.valid.bind(c.req) as (target: 'param' | 'json') => unknown;
        const result = await run({
            actorId: c.get('actor').id,
            params: valid('param') as z.output<TParams>,
            body: (body === undefined ? undefined : valid('json')) as z.output<TBody>
        });
        return c.json(result, 200);
    });
}
