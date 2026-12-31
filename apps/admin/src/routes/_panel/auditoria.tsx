import { createFileRoute } from '@tanstack/react-router';
import { AuditPage } from '../../features/audit/AuditPage.tsx';
import { auditFiltersSchema } from '../../features/audit/audit.api.ts';
import { assertPermission } from '../../features/session/session.ts';
import { pageTitle } from '../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/auditoria')({
    validateSearch: auditFiltersSchema,
    beforeLoad: ({ context }) => assertPermission({ user: context.user, permission: 'audit:read' }),
    head: () => pageTitle({ title: 'Auditoría' }),
    component: AuditRoute
});

function AuditRoute() {
    const filters = Route.useSearch();
    const navigate = Route.useNavigate();
    return (
        <AuditPage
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
