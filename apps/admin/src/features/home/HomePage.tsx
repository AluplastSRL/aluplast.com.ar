import type { CurrentUserResponse, OrderAdminResponse } from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import {
    Building2,
    ClipboardList,
    Inbox,
    type LucideIcon,
    MessageSquareText,
    Newspaper,
    Package,
    PanelsTopLeft,
    PencilLine
} from 'lucide-react';
import { Callout } from '../../components/ui/Badge.tsx';
import { Card, FigureGrid, Halves, Stack } from '../../components/ui/layout.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { ShortList } from '../../components/ui/ShortList.tsx';
import { CardLink, FigureLink, Hint, TextLink } from '../../components/ui/text.tsx';
import { formatDateTime } from '../../lib/dates.ts';
import { emailsQuery } from '../emails/emails.api.ts';
import { inquiriesQuery } from '../inquiries/inquiries.api.ts';
import { type OrderFilters, ordersQuery } from '../orders/orders.api.ts';
import { productsQuery } from '../products/products.api.ts';
import { ContentDrafts } from './ContentDrafts.tsx';

const ORDERS_SHOWN = 5;

/** What can be started from here, and the permission of each one. */
const SHORTCUTS = [
    {
        label: 'Nuevo producto',
        to: '/catalogo/productos/nuevo/',
        icon: Package,
        permission: 'catalog:write'
    },
    {
        label: 'Nueva obra',
        to: '/contenido/obras/nueva/',
        icon: Building2,
        permission: 'content:write'
    },
    {
        label: 'Nuevo artículo',
        to: '/contenido/novedades/nueva/',
        icon: Newspaper,
        permission: 'content:write'
    },
    {
        label: 'Textos de los sitios',
        to: '/sitios/',
        icon: PanelsTopLeft,
        permission: 'content:write'
    }
] as const;

/** What needs attention today, according to the permissions. */
export function HomePage({ user }: { readonly user: CurrentUserResponse }) {
    const { permissions } = user;
    const shortcuts = SHORTCUTS.filter(({ permission }) => permissions.includes(permission));
    const canSeeOrders = permissions.includes('orders:read');
    const newOrders: OrderFilters = { estado: 'new' };
    const ownOrders: OrderFilters = { estado: 'in_progress', vendedor: user.id };
    return (
        <>
            <PageHeader
                title={`Hola, ${user.name}`}
                description="Lo que hay para hacer hoy en los sitios de Aluplast."
            />
            <Stack>
                {permissions.includes('emails:manage') && <FailedEmails />}
                <FigureGrid>
                    {canSeeOrders && (
                        <>
                            <OrdersFigure label="Sin tomar" icon={Inbox} filters={newOrders} />
                            <OrdersFigure
                                label="En seguimiento"
                                icon={ClipboardList}
                                filters={ownOrders}
                            />
                        </>
                    )}
                    {permissions.includes('inquiries:read') && <InquiriesFigure />}
                    {permissions.includes('catalog:read') && <CatalogFigures />}
                </FigureGrid>
                {shortcuts.length > 0 && (
                    <Card title="Accesos rápidos">
                        <FigureGrid>
                            {shortcuts.map(({ label, to, icon }) => (
                                <li key={to}>
                                    <CardLink to={to} icon={icon}>
                                        {label}
                                    </CardLink>
                                </li>
                            ))}
                        </FigureGrid>
                    </Card>
                )}
                {canSeeOrders && (
                    <Halves>
                        <Orders
                            title="Pedidos nuevos"
                            emptyText="No hay pedidos sin tomar."
                            filters={newOrders}
                        />
                        <Orders
                            title="Mis pedidos en seguimiento"
                            emptyText="No tiene pedidos en seguimiento."
                            filters={ownOrders}
                        />
                    </Halves>
                )}
                {permissions.includes('content:write') && <ContentDrafts />}
            </Stack>
        </>
    );
}

function OrdersFigure({
    label,
    icon,
    filters
}: {
    readonly label: string;
    readonly icon: LucideIcon;
    readonly filters: OrderFilters;
}) {
    // The same query of the list below, so it is asked only once.
    const { data } = useQuery(ordersQuery({ filters, pageSize: ORDERS_SHOWN }));
    return (
        <li>
            <FigureLink
                to="/pedidos/"
                search={filters}
                label={label}
                icon={icon}
                value={data?.total}
            />
        </li>
    );
}

const NEW_INQUIRIES = { estado: 'new' } as const;

function InquiriesFigure() {
    const { data } = useQuery(inquiriesQuery({ filters: NEW_INQUIRIES, pageSize: 1 }));
    return (
        <li>
            <FigureLink
                to="/consultas/"
                search={NEW_INQUIRIES}
                label="Consultas nuevas"
                icon={MessageSquareText}
                value={data?.total}
            />
        </li>
    );
}

function CatalogFigures() {
    const products = useQuery(productsQuery({ query: { pageSize: 1 } }));
    const drafts = useQuery(productsQuery({ query: { pageSize: 1, status: 'draft' } }));
    return (
        <>
            <li>
                <FigureLink
                    to="/catalogo/productos/"
                    label="Productos cargados"
                    icon={Package}
                    value={products.data?.total}
                />
            </li>
            <li>
                <FigureLink
                    to="/catalogo/productos/"
                    search={{ estado: 'draft' }}
                    label="Productos en borrador"
                    icon={PencilLine}
                    value={drafts.data?.total}
                />
            </li>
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
    const orders = useQuery(ordersQuery({ filters, pageSize: ORDERS_SHOWN }));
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

const FAILED = { estado: 'failed' } as const;

function FailedEmails() {
    const { data, error } = useQuery(emailsQuery({ filters: FAILED, pageSize: 1 }));
    const total = data?.total ?? 0;
    if (total === 0) return <ErrorMessage error={error} />;
    return (
        <Callout tone="warning">
            {total === 1
                ? 'Hay un correo que no se pudo enviar. '
                : `Hay ${total} correos que no se pudieron enviar. `}
            <TextLink to="/correos/" search={FAILED}>
                Ver correos fallidos
            </TextLink>
        </Callout>
    );
}
