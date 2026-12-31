import { createFileRoute } from '@tanstack/react-router';
import { newsFiltersSchema } from '../../../../features/sections/filters.ts';
import { NewsPage } from '../../../../features/sections/NewsPage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/contenido/novedades/')({
    validateSearch: newsFiltersSchema,
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'content:read' }),
    head: () => pageTitle({ title: 'Novedades' }),
    component: ListRoute
});

function ListRoute() {
    const filters = Route.useSearch();
    const { user } = Route.useRouteContext();
    const navigate = Route.useNavigate();
    return (
        <NewsPage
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
