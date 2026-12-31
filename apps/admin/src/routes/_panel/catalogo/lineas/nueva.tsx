import { createFileRoute } from '@tanstack/react-router';
import { LinePage } from '../../../../features/catalog/LinePage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/catalogo/lineas/nueva')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'catalog:write' }),
    head: () => pageTitle({ title: 'Nueva línea' }),
    component: EditorRoute
});

function EditorRoute() {
    const { user } = Route.useRouteContext();
    return <LinePage id={null} user={user} />;
}
