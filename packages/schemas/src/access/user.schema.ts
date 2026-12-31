import { z } from 'zod';
import { emailSchema, idSchema, nameSchema, timestampSchema } from '../common/fields.ts';
import { idParamsSchema, pageOf, paginationFields, searchQuerySchema } from '../common/http.ts';
import { userRoleSchema, userStatusSchema } from '../enums.ts';
import { permissionSchema } from './permissions.ts';

/** Panel user as shown to an administrator. It never includes credentials. */
export const userSchema = z
    .object({
        id: idSchema,
        name: nameSchema,
        email: emailSchema,
        role: userRoleSchema,
        status: userStatusSchema,
        createdAt: timestampSchema,
        updatedAt: timestampSchema
    })
    .meta({ id: 'User' });
export type User = z.infer<typeof userSchema>;

/** Password rules, shared by the panel forms and the API. */
export const passwordSchema = z.string().min(12).max(128);

/** Email and password sign in. */
export const signInSchema = z.strictObject({
    email: emailSchema,
    password: z.string().min(1).max(128)
});
export type SignIn = z.infer<typeof signInSchema>;

/** Sets a password with the single-use token of an invitation or a recovery. */
export const setPasswordSchema = z.strictObject({
    token: z.string().min(1).max(512),
    newPassword: passwordSchema
});
export type SetPassword = z.infer<typeof setPasswordSchema>;

/** Creates a user without password: the invitation link lets them choose it. */
export const userInviteSchema = z.strictObject({
    name: nameSchema,
    email: emailSchema,
    role: userRoleSchema
});
export type UserInvite = z.infer<typeof userInviteSchema>;

/** The link is returned only once, when it is created. */
export const userInviteResponseSchema = z
    .object({ user: userSchema, invitationUrl: z.url(), expiresAt: timestampSchema })
    .meta({ id: 'UserInviteResponse' });
export type UserInviteResponse = z.infer<typeof userInviteResponseSchema>;

/** Link for somebody who forgot the password. It is returned only once. */
export const userPasswordLinkResponseSchema = z
    .object({ user: userSchema, passwordUrl: z.url(), expiresAt: timestampSchema })
    .meta({ id: 'UserPasswordLinkResponse' });
export type UserPasswordLinkResponse = z.infer<typeof userPasswordLinkResponseSchema>;

export const userRoleUpdateSchema = z.strictObject({ role: userRoleSchema });
export type UserRoleUpdate = z.infer<typeof userRoleUpdateSchema>;

export const userIdParamsSchema = idParamsSchema;

export const userListQuerySchema = z.object({
    ...paginationFields,
    q: searchQuerySchema,
    role: userRoleSchema.optional()
});
export type UserListQuery = z.infer<typeof userListQuerySchema>;

export const userListResponseSchema = pageOf({ item: userSchema }).meta({ id: 'UserList' });
export type UserListResponse = z.infer<typeof userListResponseSchema>;

/** Signed-in user with the permissions granted by the role. */
export const currentUserResponseSchema = z
    .object({
        id: idSchema,
        name: nameSchema,
        email: emailSchema,
        role: userRoleSchema,
        permissions: z.array(permissionSchema)
    })
    .meta({ id: 'CurrentUser' });
export type CurrentUserResponse = z.infer<typeof currentUserResponseSchema>;
