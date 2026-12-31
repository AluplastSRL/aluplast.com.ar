import {
    passwordSchema,
    USER_ROLES,
    type UserRole,
    userInviteResponseSchema,
    userListResponseSchema
} from '@repo/schemas';
import type { LoadApi } from './api.ts';
import type { Journal } from './journal.ts';

const NAMES: Readonly<Record<UserRole, string>> = {
    admin: 'Prueba administración',
    user: 'Prueba contenidos',
    comercial: 'Prueba comercial'
};

/** Reserved domain: nobody receives its mail. */
export const testEmail = ({ role }: { readonly role: UserRole }): string =>
    `prueba-${role}@example.com`;

/** Only for a local API. It is in the README on purpose: it protects nothing. */
export const LOCAL_USERS_PASSWORD = 'Password123!';

/** Password of the test users. Outside this machine the public one is not accepted. */
export function chooseUsersPassword({
    given,
    isLocal
}: {
    readonly given: string | undefined;
    readonly isLocal: boolean;
}): string {
    const password = given ?? (isLocal ? LOCAL_USERS_PASSWORD : '');
    if (!passwordSchema.safeParse(password).success) {
        throw new Error(
            'LEGACY_LOAD_USERS_PASSWORD: 8 caracteres o más, con minúscula, mayúscula, número y carácter especial'
        );
    }
    if (!isLocal && password === LOCAL_USERS_PASSWORD) {
        throw new Error('LEGACY_LOAD_USERS_PASSWORD: esa contraseña es pública, elija otra');
    }
    return password;
}

/** Creates one user of each role with an invitation, and accepts it with the test password. */
export async function loadTestUsers({
    api,
    password,
    journal
}: {
    readonly api: LoadApi;
    readonly password: string;
    readonly journal: Journal;
}): Promise<void> {
    const users = await api.listAll({ path: '/admin/users', schema: userListResponseSchema });
    for (const role of USER_ROLES) {
        const email = testEmail({ role });
        const existing = users.find((user) => user.email === email);
        // Whoever already chose a password keeps it.
        if (existing !== undefined && existing.status !== 'invited') continue;
        const { invitationUrl } = await api.send({
            method: 'POST',
            ...(existing === undefined
                ? { path: '/admin/users', body: { name: NAMES[role], email, role } }
                : { path: `/admin/users/${existing.id}/invitation` }),
            schema: userInviteResponseSchema
        });
        const token = new URLSearchParams(new URL(invitationUrl).hash.slice(1)).get('token');
        await api.access({ path: '/reset-password', body: { token, newPassword: password } });
        journal.created('Usuarios de prueba');
    }
}
