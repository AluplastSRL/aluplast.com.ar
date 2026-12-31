import { createFileRoute } from '@tanstack/react-router';
import { siteFiltersSchema } from '../../../../features/sections/filters.ts';
import { ProjectsPage } from '../../../../features/sections/ProjectsPage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/contenido/obras/')({
    validateSearch: siteFiltersSchema,
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'content:read' }),
    head: () => pageTitle({ title: 'Obras' }),
    component: ListRoute
});

function ListRoute() {
    const filters = Route.useSearch();
    const { user } = Route.useRouteContext();
    const navigate = Route.useNavigate();
    return (
        <ProjectsPage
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
