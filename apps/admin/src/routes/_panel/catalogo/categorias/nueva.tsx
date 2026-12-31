import { createFileRoute } from '@tanstack/react-router';
import { CategoryPage } from '../../../../features/catalog/CategoryPage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/catalogo/categorias/nueva')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'catalog:write' }),
    head: () => pageTitle({ title: 'Nueva categoría' }),
    component: EditorRoute
});

function EditorRoute() {
    const { user } = Route.useRouteContext();
    return <CategoryPage id={null} user={user} />;
}
