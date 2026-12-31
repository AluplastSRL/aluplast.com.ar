import { siteContentKeySchema, siteSchema } from '@repo/schemas';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { assertPermission } from '../../../../features/session/session.ts';
import { BlockPage } from '../../../../features/sites/BlockPage.tsx';
import { BLOCK_INFO } from '../../../../features/sites/block-info.ts';
import { pageTitle } from '../../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/sitios/$sitio/$bloque')({
    beforeLoad: ({ context, params }) => {
        assertPermission({ user: context.user, permission: 'content:read' });
        const site = siteSchema.safeParse(params.sitio).data;
        const blockKey = siteContentKeySchema.safeParse(params.bloque).data;
        if (
            site === undefined ||
            blockKey === undefined ||
            !BLOCK_INFO[blockKey].sites.includes(site)
        )
            throw redirect({ to: '/sitios/' });
        return { site, blockKey };
    },
    head: () => pageTitle({ title: 'Textos de los sitios' }),
    component: BlockRoute
});

function BlockRoute() {
    const { user, site, blockKey } = Route.useRouteContext();
    return <BlockPage key={`${site}/${blockKey}`} site={site} blockKey={blockKey} user={user} />;
}
