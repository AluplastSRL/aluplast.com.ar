import { createFileRoute } from '@tanstack/react-router';
import { RedirectsPage } from '../../features/redirects/RedirectsPage.tsx';
import { redirectFiltersSchema } from '../../features/redirects/redirects.api.ts';
import { assertPermission } from '../../features/session/session.ts';
import { pageTitle } from '../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/redirecciones')({
    validateSearch: redirectFiltersSchema,
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'redirects:read' }),
    head: () => pageTitle({ title: 'Redirecciones' }),
    component: RedirectsRoute
});

function RedirectsRoute() {
    const filters = Route.useSearch();
    const { user } = Route.useRouteContext();
    const navigate = Route.useNavigate();
    return (
        <RedirectsPage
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
