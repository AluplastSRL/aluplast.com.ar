import type { CategoryPublicResponse } from '@repo/schemas';
import { PAGE_SEGMENTS } from '@repo/schemas';

/** Fixed pages of the site. The sections share their first segment with their own pages. */
export const PATHS = {
    home: '/',
    catalog: `/${PAGE_SEGMENTS.category}/`,
    finishes: '/colores/',
    projects: `/${PAGE_SEGMENTS.project}/`,
    services: `/${PAGE_SEGMENTS.service}/`,
    news: `/${PAGE_SEGMENTS.news}/`,
    about: '/nosotros/',
    contact: '/contacto/',
    order: '/pedido/'
} as const;

export interface NavigationLink {
    readonly name: string;
    readonly href: string;
}

/** Links of the main menu, in the order of the approved design. */
export function mainLinks({ designUrl }: { readonly designUrl: string }): NavigationLink[] {
    return [
        { name: 'Catálogo', href: PATHS.catalog },
        { name: 'Colores', href: PATHS.finishes },
        { name: 'Proyectos', href: PATHS.projects },
        { name: 'Servicios', href: PATHS.services },
        { name: 'Aluplast Design', href: designUrl },
        { name: 'Noticias', href: PATHS.news },
        { name: 'Contacto', href: PATHS.contact }
    ];
}

/** Links about the company, for the footer. */
export const COMPANY_LINKS: readonly NavigationLink[] = [
    { name: 'Nosotros', href: PATHS.about },
    { name: 'Servicios', href: PATHS.services },
    { name: 'Proyectos', href: PATHS.projects },
    { name: 'Noticias', href: PATHS.news },
    { name: 'Colores', href: PATHS.finishes },
    { name: 'Contacto', href: PATHS.contact }
];

/** Top categories with something to show. */
export const topCategories = (
    categories: readonly CategoryPublicResponse[]
): CategoryPublicResponse[] =>
    categories.filter(({ parentId, productCount }) => parentId === null && productCount > 0);
