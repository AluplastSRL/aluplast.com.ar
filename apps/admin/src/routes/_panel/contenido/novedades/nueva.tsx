import { createFileRoute } from '@tanstack/react-router';
import { NewsItemPage } from '../../../../features/sections/NewsItemPage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/contenido/novedades/nueva')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'content:write' }),
    head: () => pageTitle({ title: 'Nuevo artículo' }),
    component: EditorRoute
});

function EditorRoute() {
    const { user } = Route.useRouteContext();
    return <NewsItemPage id={null} user={user} />;
}
