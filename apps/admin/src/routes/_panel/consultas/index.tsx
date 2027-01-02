import { createFileRoute } from '@tanstack/react-router';
import { InquiriesPage } from '../../../features/inquiries/InquiriesPage.tsx';
import { inquiryFiltersSchema } from '../../../features/inquiries/inquiries.api.ts';
import { assertPermission } from '../../../features/session/session.ts';
import { pageTitle } from '../../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/consultas/')({
    validateSearch: inquiryFiltersSchema,
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'inquiries:read' }),
    head: () => pageTitle({ title: 'Consultas' }),
    component: InquiriesRoute
});

function InquiriesRoute() {
    const filters = Route.useSearch();
    const navigate = Route.useNavigate();
    return (
        <InquiriesPage
            filters={filters}
            onFilter={(changes) =>
                void navigate({
                    search: { ...filters, page: undefined, ...changes },
                    replace: true
                })
            }
        />
    );
}
