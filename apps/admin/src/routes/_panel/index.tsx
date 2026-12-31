import { createFileRoute } from '@tanstack/react-router';
import { HomePage } from '../../features/home/HomePage.tsx';
import { pageTitle } from '../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/')({
    head: () => pageTitle({ title: 'Inicio' }),
    component: HomeRoute
});

function HomeRoute() {
    const { user } = Route.useRouteContext();
    return <HomePage user={user} />;
}
