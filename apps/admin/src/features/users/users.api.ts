import {
    type UserInvite,
    type UserRole,
    userInviteResponseSchema,
    userListResponseSchema,
    userPasswordLinkResponseSchema,
    userRoleSchema,
    userSchema
} from '@repo/schemas';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '../../lib/api-client.ts';

const PATH = '/api/v1/admin/users';

/** Filters of the list, as they appear in the address. Invalid values are ignored. */
export const userFiltersSchema = z.object({
    q: z.string().max(100).optional().catch(undefined),
    role: userRoleSchema.optional().catch(undefined),
    page: z.number().int().min(1).optional().catch(undefined)
});
export type UserFilters = z.infer<typeof userFiltersSchema>;

export const USERS_KEY = ['users'] as const;

/** Page of users that match the filters. */
export const usersQuery = ({ filters }: { readonly filters: UserFilters }) =>
    queryOptions({
        queryKey: [...USERS_KEY, filters],
        placeholderData: keepPreviousData,
        queryFn: ({ signal }) =>
            apiRequest({ path: PATH, query: filters, schema: userListResponseSchema, signal })
    });

/** One-time link to choose a password. */
export interface AccessLink {
    readonly name: string;
    readonly url: string;
    readonly expiresAt: string;
}

const requestInvitation = async ({
    path,
    body
}: {
    readonly path: string;
    readonly body?: UserInvite;
}): Promise<AccessLink> => {
    const { user, invitationUrl, expiresAt } = await apiRequest({
        path,
        method: 'POST',
        body,
        schema: userInviteResponseSchema
    });
    return { name: user.name, url: invitationUrl, expiresAt };
};

export const inviteUser = (input: UserInvite) => requestInvitation({ path: PATH, body: input });

/** New link for an invitation that was lost or expired. */
export const renewInvitation = ({ id }: { readonly id: string }) =>
    requestInvitation({ path: `${PATH}/${id}/invitation` });

/** Link for an active user who forgot the password. */
export async function createPasswordLink({ id }: { readonly id: string }): Promise<AccessLink> {
    const { user, passwordUrl, expiresAt } = await apiRequest({
        path: `${PATH}/${id}/password-link`,
        method: 'POST',
        schema: userPasswordLinkResponseSchema
    });
    return { name: user.name, url: passwordUrl, expiresAt };
}

export const changeUserRole = ({ id, role }: { readonly id: string; readonly role: UserRole }) =>
    apiRequest({ path: `${PATH}/${id}/role`, method: 'PATCH', body: { role }, schema: userSchema });

export const setUserAccess = ({
    id,
    isEnabled
}: {
    readonly id: string;
    readonly isEnabled: boolean;
}) =>
    apiRequest({
        path: `${PATH}/${id}/${isEnabled ? 'enable' : 'disable'}`,
        method: 'POST',
        schema: userSchema
    });
