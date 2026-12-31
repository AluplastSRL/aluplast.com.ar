import type { CurrentUserResponse, Permission } from '@repo/schemas';
import { ClipboardList, House, type LucideIcon, Users } from 'lucide-react';

interface NavigationItem {
    readonly label: string;
    readonly to: '/' | '/pedidos/' | '/usuarios/';
    readonly icon: LucideIcon;
    /** `null` means that everybody can see it. */
    readonly permission: Permission | null;
}

/** Sections of the panel, in the order of the menu. */
const NAVIGATION: readonly NavigationItem[] = [
    { label: 'Inicio', to: '/', icon: House, permission: null },
    { label: 'Pedidos', to: '/pedidos/', icon: ClipboardList, permission: 'orders:read' },
    { label: 'Usuarios', to: '/usuarios/', icon: Users, permission: 'users:manage' }
];

/** Sections that one user can open. */
export function navigationFor({ user }: { readonly user: CurrentUserResponse }) {
    return NAVIGATION.filter(
        ({ permission }) => permission === null || user.permissions.includes(permission)
    );
}
