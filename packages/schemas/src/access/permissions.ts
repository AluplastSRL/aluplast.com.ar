import { z } from 'zod';
import type { UserRole } from '../enums.ts';

/** Every permission checked by the API. The panel uses them only to hide controls. */
export const PERMISSIONS = [
    'catalog:read',
    'catalog:write',
    'catalog:restore',
    'content:read',
    'content:write',
    'content:restore',
    'media:read',
    'media:write',
    'redirects:read',
    'redirects:write',
    'orders:read',
    'orders:write',
    'orders:export',
    'inquiries:read',
    'inquiries:write',
    'users:manage',
    'audit:read',
    'emails:manage'
] as const;
export const permissionSchema = z.enum(PERMISSIONS);
export type Permission = z.infer<typeof permissionSchema>;

/**
 * Permissions of each role, denied by default. `write` covers creating, editing,
 * publishing, archiving and moving to the trash; `restore` covers the trash itself.
 */
export const ROLE_PERMISSIONS: Readonly<Record<UserRole, readonly Permission[]>> = {
    admin: PERMISSIONS,
    user: [
        'catalog:read',
        'catalog:write',
        'content:read',
        'content:write',
        'media:read',
        'media:write',
        'redirects:read'
    ],
    comercial: [
        'catalog:read',
        'media:read',
        'orders:read',
        'orders:write',
        'orders:export',
        'inquiries:read',
        'inquiries:write'
    ]
};

/** Tells whether a role has a permission. */
export function roleHasPermission({
    role,
    permission
}: {
    readonly role: UserRole;
    readonly permission: Permission;
}): boolean {
    return ROLE_PERMISSIONS[role].includes(permission);
}
