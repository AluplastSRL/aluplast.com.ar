import { createFileRoute } from '@tanstack/react-router';
import { FinishPage } from '../../../../features/catalog/FinishPage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/catalogo/colores/$id')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'catalog:read' }),
    head: () => pageTitle({ title: 'Color o tela' }),
    component: EditorRoute
});

function EditorRoute() {
    const { id } = Route.useParams();
    const { user } = Route.useRouteContext();
    return <FinishPage key={id} id={id} user={user} />;
}
