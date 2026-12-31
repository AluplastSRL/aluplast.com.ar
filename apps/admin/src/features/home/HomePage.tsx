import {
    type CurrentUserResponse,
    emailOutboxListResponseSchema,
    type OrderAdminResponse
} from '@repo/schemas';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { navigationFor } from '../../components/layout/navigation.ts';
import { Callout } from '../../components/ui/Badge.tsx';
import { CardGrid, Stack } from '../../components/ui/layout.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { ShortList } from '../../components/ui/ShortList.tsx';
import { CardLink, Hint, TextLink } from '../../components/ui/text.tsx';
import { apiRequest } from '../../lib/api-client.ts';
import { formatDateTime } from '../../lib/dates.ts';
import { type OrderFilters, ordersQuery } from '../orders/orders.api.ts';
import { ContentDrafts } from './ContentDrafts.tsx';

/** Number of emails that used all their attempts. */
const failedEmailsQuery = queryOptions({
    queryKey: ['emails', 'failed'],
    queryFn: async ({ signal }) => {
        const { total } = await apiRequest({
            path: '/api/v1/admin/email-outbox',
            query: { status: 'failed', pageSize: 1 },
            schema: emailOutboxListResponseSchema,
            signal
        });
        return total;
    }
});

/** What needs attention today, according to the permissions. */
export function HomePage({ user }: { readonly user: CurrentUserResponse }) {
    const sections = navigationFor({ user }).filter(({ to }) => to !== '/');
    return (
        <>
            <PageHeader title={`Hola, ${user.name}`} description="Administración de Aluplast" />
            <Stack>
                {user.permissions.includes('emails:manage') && <FailedEmails />}
                {user.permissions.includes('orders:read') && (
                    <>
                        <Orders
                            title="Pedidos nuevos"
                            emptyText="No hay pedidos sin tomar."
                            filters={{ estado: 'new' }}
                        />
                        <Orders
                            title="Mis pedidos en seguimiento"
                            emptyText="No tiene pedidos en seguimiento."
                            filters={{ estado: 'in_progress', vendedor: user.id }}
                        />
                    </>
                )}
                {user.permissions.includes('content:write') && <ContentDrafts />}
                {sections.length === 0 && (
                    <Hint>Todavía no hay secciones disponibles para su rol.</Hint>
                )}
                <CardGrid>
                    {sections.map(({ label, to, icon }) => (
                        <li key={to}>
                            <CardLink to={to} icon={icon}>
                                {label}
                            </CardLink>
                        </li>
                    ))}
                </CardGrid>
            </Stack>
        </>
    );
}

function Orders({
    title,
    emptyText,
    filters
}: {
    readonly title: string;
    readonly emptyText: string;
    readonly filters: OrderFilters;
}) {
    const orders = useQuery(ordersQuery({ filters, pageSize: 5 }));
    return (
        <ShortList<OrderAdminResponse>
            title={title}
            query={orders}
            emptyText={emptyText}
            link={
                <TextLink to="/pedidos/" search={filters} aria-label={`Ver todos: ${title}`}>
                    Ver todos
                </TextLink>
            }
        >
            {({ id, reference, customerName, createdAt }) => (
                <>
                    <TextLink to="/pedidos/$id/" params={{ id }}>
                        {reference}
                    </TextLink>
                    <Hint>
                        {customerName}, {formatDateTime({ value: createdAt })}
                    </Hint>
                </>
            )}
        </ShortList>
    );
}

function FailedEmails() {
    const { data: total = 0, error } = useQuery(failedEmailsQuery);
    if (total === 0) return <ErrorMessage error={error} />;
    return (
        <Callout tone="warning">
            {total === 1
                ? 'Hay un correo que no se pudo enviar.'
                : `Hay ${total} correos que no se pudieron enviar.`}
        </Callout>
    );
}
