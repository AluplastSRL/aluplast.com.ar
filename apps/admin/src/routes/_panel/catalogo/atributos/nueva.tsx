import { createFileRoute } from '@tanstack/react-router';
import { AttributePage } from '../../../../features/catalog/AttributePage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/catalogo/atributos/nueva')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'catalog:write' }),
    head: () => pageTitle({ title: 'Nuevo atributo' }),
    component: EditorRoute
});

function EditorRoute() {
    const { user } = Route.useRouteContext();
    return <AttributePage id={null} user={user} />;
}
