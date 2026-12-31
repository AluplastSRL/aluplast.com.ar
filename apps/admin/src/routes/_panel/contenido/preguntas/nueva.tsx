import { createFileRoute } from '@tanstack/react-router';
import { FaqPage } from '../../../../features/sections/FaqPage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/contenido/preguntas/nueva')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'content:write' }),
    head: () => pageTitle({ title: 'Nueva pregunta' }),
    component: EditorRoute
});

function EditorRoute() {
    const { user } = Route.useRouteContext();
    return <FaqPage id={null} user={user} />;
}
