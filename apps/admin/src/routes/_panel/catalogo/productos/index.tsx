import { createFileRoute } from '@tanstack/react-router';
import { ProductsPage, productFiltersSchema } from '../../../../features/products/ProductsPage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/catalogo/productos/')({
    validateSearch: productFiltersSchema,
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'catalog:read' }),
    head: () => pageTitle({ title: 'Productos' }),
    component: ListRoute
});

function ListRoute() {
    const filters = Route.useSearch();
    const { user } = Route.useRouteContext();
    const navigate = Route.useNavigate();
    return (
        <ProductsPage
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
