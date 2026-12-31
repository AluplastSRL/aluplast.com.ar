import { createFileRoute } from '@tanstack/react-router';
import { NewsItemPage } from '../../../../features/sections/NewsItemPage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/contenido/novedades/$id')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'content:read' }),
    head: () => pageTitle({ title: 'Novedad' }),
    component: EditorRoute
});

function EditorRoute() {
    const { id } = Route.useParams();
    const { user } = Route.useRouteContext();
    return <NewsItemPage key={id} id={id} user={user} />;
}
