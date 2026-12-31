import { createFileRoute } from '@tanstack/react-router';
import { BranchPage } from '../../../../features/sections/BranchPage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/contenido/sucursales/$id')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'content:read' }),
    head: () => pageTitle({ title: 'Sucursal' }),
    component: EditorRoute
});

function EditorRoute() {
    const { id } = Route.useParams();
    const { user } = Route.useRouteContext();
    return <BranchPage key={id} id={id} user={user} />;
}
