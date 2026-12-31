import { createFileRoute } from '@tanstack/react-router';
import { OrderPage } from '../../../features/orders/OrderPage.tsx';
import { assertPermission } from '../../../features/session/session.ts';
import { pageTitle } from '../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/pedidos/$id')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'orders:read' }),
    head: () => pageTitle({ title: 'Pedido' }),
    component: OrderRoute
});

function OrderRoute() {
    const { id } = Route.useParams();
    const { user } = Route.useRouteContext();
    return <OrderPage key={id} id={id} user={user} />;
}
