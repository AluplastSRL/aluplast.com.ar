import { createFileRoute } from '@tanstack/react-router';
import { FinishesPage } from '../../../../features/catalog/FinishesPage.tsx';
import { finishFiltersSchema } from '../../../../features/catalog/filters.ts';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/catalogo/colores/')({
    validateSearch: finishFiltersSchema,
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'catalog:read' }),
    head: () => pageTitle({ title: 'Colores y telas' }),
    component: ListRoute
});

function ListRoute() {
    const filters = Route.useSearch();
    const { user } = Route.useRouteContext();
    const navigate = Route.useNavigate();
    return (
        <FinishesPage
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
