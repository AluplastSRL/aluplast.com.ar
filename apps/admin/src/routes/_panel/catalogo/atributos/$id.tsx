import { createFileRoute } from '@tanstack/react-router';
import { AttributePage } from '../../../../features/catalog/AttributePage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/catalogo/atributos/$id')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'catalog:read' }),
    head: () => pageTitle({ title: 'Atributo' }),
    component: EditorRoute
});

function EditorRoute() {
    const { id } = Route.useParams();
    const { user } = Route.useRouteContext();
    return <AttributePage key={id} id={id} user={user} />;
}
