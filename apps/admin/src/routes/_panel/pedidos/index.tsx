import { createFileRoute } from '@tanstack/react-router';
import { OrdersPage } from '../../../features/orders/OrdersPage.tsx';
import { orderFiltersSchema } from '../../../features/orders/orders.api.ts';
import { assertPermission } from '../../../features/session/session.ts';
import { pageTitle } from '../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/pedidos/')({
    validateSearch: orderFiltersSchema,
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'orders:read' }),
    head: () => pageTitle({ title: 'Pedidos' }),
    component: OrdersRoute
});

function OrdersRoute() {
    const filters = Route.useSearch();
    const { user } = Route.useRouteContext();
    const navigate = Route.useNavigate();
    return (
        <OrdersPage
            filters={filters}
            currentUserId={user.id}
            canExport={user.permissions.includes('orders:export')}
            onFilter={(search) => void navigate({ search, replace: true })}
        />
    );
}
