import { createFileRoute } from '@tanstack/react-router';
import { PartnerPage } from '../../../../features/sections/PartnerPage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/contenido/empresas/nueva')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'content:write' }),
    head: () => pageTitle({ title: 'Nueva empresa' }),
    component: EditorRoute
});

function EditorRoute() {
    const { user } = Route.useRouteContext();
    return <PartnerPage id={null} user={user} />;
}
