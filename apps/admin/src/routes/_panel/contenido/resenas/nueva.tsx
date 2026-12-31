import { createFileRoute } from '@tanstack/react-router';
import { ReviewPage } from '../../../../features/sections/ReviewPage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/contenido/resenas/nueva')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'content:write' }),
    head: () => pageTitle({ title: 'Nueva reseña' }),
    component: EditorRoute
});

function EditorRoute() {
    const { user } = Route.useRouteContext();
    return <ReviewPage id={null} user={user} />;
}
