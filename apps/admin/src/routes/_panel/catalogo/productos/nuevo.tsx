import { createFileRoute } from '@tanstack/react-router';
import { NewProductPage } from '../../../../features/products/ProductPage.tsx';
import { assertPermission } from '../../../../features/session/session.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/catalogo/productos/nuevo')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'catalog:write' }),
    head: () => pageTitle({ title: 'Nuevo producto' }),
    component: NewProductPage
});
