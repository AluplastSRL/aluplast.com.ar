import { createFileRoute } from '@tanstack/react-router';
import { CategoriesPage } from '../../../../features/catalog/CategoriesPage.tsx';
import { categoryFiltersSchema } from '../../../../features/catalog/filters.ts';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/catalogo/categorias/')({
    validateSearch: categoryFiltersSchema,
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'catalog:read' }),
    head: () => pageTitle({ title: 'Categorías' }),
    component: ListRoute
});

function ListRoute() {
    const filters = Route.useSearch();
    const { user } = Route.useRouteContext();
    const navigate = Route.useNavigate();
    return (
        <CategoriesPage
            user={user}
            filters={filters}
            onFilter={(changes) =>
                void navigate({
                    search: (current) => ({ ...current, page: undefined, ...changes }),
                    replace: true
                })
            }
        />
    );
}
