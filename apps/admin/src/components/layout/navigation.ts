import type { CurrentUserResponse, Permission } from '@repo/schemas';
import {
    Building2,
    CircleQuestionMark,
    ClipboardList,
    FolderTree,
    Hammer,
    Handshake,
    History,
    House,
    Layers,
    ListFilter,
    type LucideIcon,
    Mail,
    MapPin,
    MessageSquareText,
    Newspaper,
    Package,
    Palette,
    PanelsTopLeft,
    Signpost,
    Star,
    Users
} from 'lucide-react';

interface NavigationItem {
    readonly label: string;
    readonly to:
        | '/'
        | '/pedidos/'
        | '/consultas/'
        | '/catalogo/productos/'
        | '/catalogo/categorias/'
        | '/catalogo/lineas/'
        | '/catalogo/colores/'
        | '/catalogo/atributos/'
        | '/contenido/obras/'
        | '/contenido/novedades/'
        | '/contenido/servicios/'
        | '/contenido/sucursales/'
        | '/contenido/empresas/'
        | '/contenido/preguntas/'
        | '/contenido/resenas/'
        | '/sitios/'
        | '/redirecciones/'
        | '/usuarios/'
        | '/auditoria/'
        | '/correos/';
    readonly icon: LucideIcon;
    /** Title of the part of the menu where it goes. `null` means before all of them. */
    readonly group: 'Catálogo' | 'Contenido' | 'Sitios' | 'Sistema' | null;
    /** `null` means that everybody can see it. */
    readonly permission: Permission | null;
}

/** Sections of the panel, in the order of the menu. */
const NAVIGATION: readonly NavigationItem[] = [
    {
        label: 'Inicio',
        to: '/',
        icon: House,
        group: null,
        permission: null
    },
    {
        label: 'Pedidos',
        to: '/pedidos/',
        icon: ClipboardList,
        group: null,
        permission: 'orders:read'
    },
    {
        label: 'Consultas',
        to: '/consultas/',
        icon: MessageSquareText,
        group: null,
        permission: 'inquiries:read'
    },
    {
        label: 'Productos',
        to: '/catalogo/productos/',
        icon: Package,
        group: 'Catálogo',
        permission: 'catalog:read'
    },
    {
        label: 'Categorías',
        to: '/catalogo/categorias/',
        icon: FolderTree,
        group: 'Catálogo',
        permission: 'catalog:read'
    },
    {
        label: 'Líneas',
        to: '/catalogo/lineas/',
        icon: Layers,
        group: 'Catálogo',
        permission: 'catalog:read'
    },
    {
        label: 'Colores y telas',
        to: '/catalogo/colores/',
        icon: Palette,
        group: 'Catálogo',
        permission: 'catalog:read'
    },
    {
        label: 'Atributos',
        to: '/catalogo/atributos/',
        icon: ListFilter,
        group: 'Catálogo',
        permission: 'catalog:read'
    },
    {
        label: 'Obras',
        to: '/contenido/obras/',
        icon: Building2,
        group: 'Contenido',
        permission: 'content:read'
    },
    {
        label: 'Novedades',
        to: '/contenido/novedades/',
        icon: Newspaper,
        group: 'Contenido',
        permission: 'content:read'
    },
    {
        label: 'Servicios',
        to: '/contenido/servicios/',
        icon: Hammer,
        group: 'Contenido',
        permission: 'content:read'
    },
    {
        label: 'Sucursales',
        to: '/contenido/sucursales/',
        icon: MapPin,
        group: 'Contenido',
        permission: 'content:read'
    },
    {
        label: 'Empresas',
        to: '/contenido/empresas/',
        icon: Handshake,
        group: 'Contenido',
        permission: 'content:read'
    },
    {
        label: 'Preguntas frecuentes',
        to: '/contenido/preguntas/',
        icon: CircleQuestionMark,
        group: 'Contenido',
        permission: 'content:read'
    },
    {
        label: 'Reseñas',
        to: '/contenido/resenas/',
        icon: Star,
        group: 'Contenido',
        permission: 'content:read'
    },
    {
        label: 'Textos de los sitios',
        to: '/sitios/',
        icon: PanelsTopLeft,
        group: 'Sitios',
        permission: 'content:read'
    },
    {
        label: 'Redirecciones',
        to: '/redirecciones/',
        icon: Signpost,
        group: 'Sitios',
        permission: 'redirects:read'
    },
    {
        label: 'Usuarios',
        to: '/usuarios/',
        icon: Users,
        group: 'Sistema',
        permission: 'users:manage'
    },
    {
        label: 'Auditoría',
        to: '/auditoria/',
        icon: History,
        group: 'Sistema',
        permission: 'audit:read'
    },
    {
        label: 'Correos',
        to: '/correos/',
        icon: Mail,
        group: 'Sistema',
        permission: 'emails:manage'
    }
];

/** Sections that one user can open. */
function navigationFor({ user }: { readonly user: CurrentUserResponse }) {
    return NAVIGATION.filter(
        ({ permission }) => permission === null || user.permissions.includes(permission)
    );
}

/** The same sections, by the parts of the menu that this user has. */
export function navigationGroupsFor({ user }: { readonly user: CurrentUserResponse }) {
    const items = navigationFor({ user });
    const titles = [...new Set(items.map(({ group }) => group))];
    return titles.map((title) => ({ title, items: items.filter(({ group }) => group === title) }));
}
