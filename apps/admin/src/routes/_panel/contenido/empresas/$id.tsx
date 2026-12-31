import { createFileRoute } from '@tanstack/react-router';
import { PartnerPage } from '../../../../features/sections/PartnerPage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/contenido/empresas/$id')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'content:read' }),
    head: () => pageTitle({ title: 'Empresa' }),
    component: EditorRoute
});

function EditorRoute() {
    const { id } = Route.useParams();
    const { user } = Route.useRouteContext();
    return <PartnerPage key={id} id={id} user={user} />;
}
