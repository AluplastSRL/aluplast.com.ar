import { createFileRoute } from '@tanstack/react-router';
import { EmailsPage } from '../../features/emails/EmailsPage.tsx';
import { emailFiltersSchema } from '../../features/emails/emails.api.ts';
import { assertPermission } from '../../features/session/session.ts';
import { pageTitle } from '../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/correos')({
    validateSearch: emailFiltersSchema,
    beforeLoad: ({ context }) =>
        assertPermission({ user: context.user, permission: 'emails:manage' }),
    head: () => pageTitle({ title: 'Correos' }),
    component: EmailsRoute
});

function EmailsRoute() {
    const filters = Route.useSearch();
    const navigate = Route.useNavigate();
    return (
        <EmailsPage
            filters={filters}
            onFilter={(changes) =>
                void navigate({
                    search: (current) => ({ ...current, page: undefined, ...changes }),
                    replace: true
                })
            }
        />
    );
}
