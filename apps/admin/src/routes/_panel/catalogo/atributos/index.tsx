import { createFileRoute } from '@tanstack/react-router';
import { AttributesPage } from '../../../../features/catalog/AttributesPage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/catalogo/atributos/')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'catalog:read' }),
    head: () => pageTitle({ title: 'Atributos' }),
    component: ListRoute
});

function ListRoute() {
    const { user } = Route.useRouteContext();
    return <AttributesPage user={user} />;
}
