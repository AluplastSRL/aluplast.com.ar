import { createFileRoute } from '@tanstack/react-router';
import { ProjectPage } from '../../../../features/sections/ProjectPage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/contenido/obras/nueva')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'content:write' }),
    head: () => pageTitle({ title: 'Nueva obra' }),
    component: EditorRoute
});

function EditorRoute() {
    const { user } = Route.useRouteContext();
    return <ProjectPage id={null} user={user} />;
}
