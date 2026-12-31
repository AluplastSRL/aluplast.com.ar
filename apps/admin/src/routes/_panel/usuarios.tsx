import { createFileRoute } from '@tanstack/react-router';
import { assertPermission } from '../../features/session/session.ts';
import { UsersPage } from '../../features/users/UsersPage.tsx';
import { userFiltersSchema } from '../../features/users/users.api.ts';
import { pageTitle } from '../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/usuarios')({
    validateSearch: userFiltersSchema,
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'users:manage' }),
    head: () => pageTitle({ title: 'Usuarios' }),
    component: UsersRoute
});

function UsersRoute() {
    const filters = Route.useSearch();
    const { user } = Route.useRouteContext();
    const navigate = Route.useNavigate();
    return (
        <UsersPage
            filters={filters}
            currentUserId={user.id}
            onFilter={(search) => void navigate({ search, replace: true })}
        />
    );
}
