import { createFileRoute } from '@tanstack/react-router';
import { InquiryPage } from '../../../features/inquiries/InquiryPage.tsx';
import { assertPermission } from '../../../features/session/session.ts';
import { pageTitle } from '../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/consultas/$id')({
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'inquiries:read' }),
    head: () => pageTitle({ title: 'Consulta' }),
    component: InquiryRoute
});

function InquiryRoute() {
    const { id } = Route.useParams();
    const { user } = Route.useRouteContext();
    return <InquiryPage key={id} id={id} user={user} />;
}
