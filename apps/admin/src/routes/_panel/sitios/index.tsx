import { createFileRoute } from '@tanstack/react-router';
import { assertPermission } from '../../../features/session/session.ts';
import { SitesPage } from '../../../features/sites/SitesPage.tsx';
import { pageTitle } from '../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/sitios/')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'content:read' }),
    head: () => pageTitle({ title: 'Textos de los sitios' }),
    component: SitesPage
});
