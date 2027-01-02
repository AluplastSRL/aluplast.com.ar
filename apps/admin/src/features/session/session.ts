import {
    type CurrentUserResponse,
    currentUserResponseSchema,
    type Permission,
    permissionSchema,
    type SignIn
} from '@repo/schemas';
import { type QueryClient, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '../../lib/api-client.ts';
import { ApiRequestError, hasErrorCode } from '../../lib/api-error.ts';

const doneSchema = z.object({ done: z.literal(true) });

/**
 * User as this panel understands it. A newer API can name permissions that this version does
 * not know: they are ignored, so nobody is left out while the panel is updated.
 */
export const panelUserSchema = currentUserResponseSchema.extend({
    permissions: z
        .array(z.string())
        .transform((names) => names.flatMap((name) => permissionSchema.safeParse(name).data ?? []))
});

/** Signed-in user, or `null` without a session. */
export const currentUserQuery = queryOptions({
    queryKey: ['current-user'],
    staleTime: 60_000,
    queryFn: async ({ signal }): Promise<CurrentUserResponse | null> => {
        try {
            return await apiRequest({
                path: '/api/v1/admin/me',
                schema: panelUserSchema,
                signal
            });
        } catch (error) {
            if (hasErrorCode({ error, code: 'unauthenticated' })) return null;
            throw error;
        }
    }
});

const OWNER_KEY = ['data-owner'];

/** Drops the data in memory when it was loaded by another user. */
export function claimData({
    queryClient,
    userId
}: {
    readonly queryClient: QueryClient;
    readonly userId: string;
}): void {
    const owner = queryClient.getQueryData<string>(OWNER_KEY);
    queryClient.setQueryData(OWNER_KEY, userId);
    if (owner === undefined || owner === userId) return;
    const kept: readonly unknown[] = [OWNER_KEY[0], currentUserQuery.queryKey[0]];
    void queryClient.resetQueries({ predicate: ({ queryKey }) => !kept.includes(queryKey[0]) });
}

const post = ({ operation, body }: { readonly operation: string; readonly body: unknown }) =>
    apiRequest({ path: `/api/auth/${operation}`, method: 'POST', body, schema: doneSchema });

export const signIn = (input: SignIn) => post({ operation: 'sign-in/email', body: input });

export const signOut = () => post({ operation: 'sign-out', body: {} });

/** The answer is the same whether the account exists or not. */
export const requestPasswordReset = (input: { readonly email: string }) =>
    post({ operation: 'request-password-reset', body: input });

export const resetPassword = (input: { readonly token: string; readonly newPassword: string }) =>
    post({ operation: 'reset-password', body: input });

/** Changes the own password and closes the other sessions. */
export const changePassword = (input: {
    readonly currentPassword: string;
    readonly newPassword: string;
}) => post({ operation: 'change-password', body: input });

/** Only hides sections that would not work: the API checks every request. */
export function assertPermission({
    user,
    permission
}: {
    readonly user: CurrentUserResponse;
    readonly permission: Permission;
}): void {
    if (user.permissions.includes(permission)) return;
    throw new ApiRequestError({ code: 'forbidden', message: `Missing ${permission}` });
}
