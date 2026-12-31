import type { CurrentUserResponse, Permission } from '@repo/schemas';
import {
    ClipboardList,
    FolderTree,
    House,
    Layers,
    ListFilter,
    type LucideIcon,
    Package,
    Palette,
    Users
} from 'lucide-react';

interface NavigationItem {
    readonly label: string;
    readonly to:
        | '/'
        | '/pedidos/'
        | '/catalogo/productos/'
        | '/catalogo/categorias/'
        | '/catalogo/lineas/'
        | '/catalogo/colores/'
        | '/catalogo/atributos/'
        | '/usuarios/';
    readonly icon: LucideIcon;
    /** `null` means that everybody can see it. */
    readonly permission: Permission | null;
}

/** Sections of the panel, in the order of the menu. */
const NAVIGATION: readonly NavigationItem[] = [
    { label: 'Inicio', to: '/', icon: House, permission: null },
    { label: 'Pedidos', to: '/pedidos/', icon: ClipboardList, permission: 'orders:read' },
    {
        label: 'Productos',
        to: '/catalogo/productos/',
        icon: Package,
        permission: 'catalog:read'
    },
    {
        label: 'Categorías',
        to: '/catalogo/categorias/',
        icon: FolderTree,
        permission: 'catalog:read'
    },
    { label: 'Líneas', to: '/catalogo/lineas/', icon: Layers, permission: 'catalog:read' },
    {
        label: 'Colores y telas',
        to: '/catalogo/colores/',
        icon: Palette,
        permission: 'catalog:read'
    },
    {
        label: 'Atributos',
        to: '/catalogo/atributos/',
        icon: ListFilter,
        permission: 'catalog:read'
    },
    { label: 'Usuarios', to: '/usuarios/', icon: Users, permission: 'users:manage' }
];

/** Sections that one user can open. */
export function navigationFor({ user }: { readonly user: CurrentUserResponse }) {
    return NAVIGATION.filter(
        ({ permission }) => permission === null || user.permissions.includes(permission)
    );
}
