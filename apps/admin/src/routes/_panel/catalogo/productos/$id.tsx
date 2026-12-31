import { createFileRoute } from '@tanstack/react-router';
import { ProductPage } from '../../../../features/products/ProductPage.tsx';
import { productTabSchema } from '../../../../features/products/product-filters.ts';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/catalogo/productos/$id')({
    validateSearch: productTabSchema,
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'catalog:read' }),
    head: () => pageTitle({ title: 'Producto' }),
    component: EditorRoute
});

function EditorRoute() {
    const { id } = Route.useParams();
    const { pestana } = Route.useSearch();
    const { user } = Route.useRouteContext();
    const navigate = Route.useNavigate();
    return (
        <ProductPage
            key={id}
            id={id}
            user={user}
            tab={pestana}
            onTab={(tab) => void navigate({ search: { pestana: tab }, replace: true })}
        />
    );
}
