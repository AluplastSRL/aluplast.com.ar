import type { CategoryPublicResponse } from '@repo/schemas';
import { buildPagePath, PAGE_SEGMENTS } from '@repo/schemas';

/** Fixed pages of the site. The sections share their first segment with their own pages. */
export const PATHS = {
    home: '/',
    catalog: `/${PAGE_SEGMENTS.category}/`,
    finishes: '/colores/',
    projects: `/${PAGE_SEGMENTS.project}/`,
    services: `/${PAGE_SEGMENTS.service}/`,
    news: `/${PAGE_SEGMENTS.news}/`,
    branches: `/${PAGE_SEGMENTS.branch}/`,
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
    { name: 'Sucursales', href: PATHS.branches },
    { name: 'Contacto', href: PATHS.contact }
];

/** Top categories with something to show. */
export const topCategories = (
    categories: readonly CategoryPublicResponse[]
): CategoryPublicResponse[] =>
    categories.filter(({ parentId, productCount }) => parentId === null && productCount > 0);

/** Address of a category. */
export const categoryHref = ({ slug }: Pick<CategoryPublicResponse, 'slug'>): string =>
    buildPagePath({ kind: 'category', slug });

/** Category offered next to a list of products. */
export interface CategorySection extends NavigationLink {
    readonly total: number;
    readonly isCurrent: boolean;
}

/**
 * Categories to go to from a catalog page: the top ones or, inside one, it and its children.
 * A category without children has nothing else to offer.
 */
export function categorySections({
    categories,
    category
}: {
    readonly categories: readonly CategoryPublicResponse[];
    readonly category: CategoryPublicResponse | null;
}): CategorySection[] {
    const sectionOf = (item: CategoryPublicResponse): CategorySection => ({
        name: item.name,
        href: categoryHref(item),
        total: item.productCount,
        isCurrent: item.id === category?.id
    });
    if (category === null) return topCategories(categories).map(sectionOf);
    const root = categories.find(({ id }) => id === category.parentId) ?? category;
    const children = categories.filter(
        ({ parentId, productCount }) => parentId === root.id && productCount > 0
    );
    if (children.length === 0) return [];
    return [{ ...sectionOf(root), name: 'Todos' }, ...children.map(sectionOf)];
}
