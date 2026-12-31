import {
    CUSTOMER_TYPE_LABELS,
    type CurrentUserResponse,
    type OrderAdminDetail,
    SITE_LABELS
} from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '../../components/ui/Badge.tsx';
import { DataTable } from '../../components/ui/DataTable.tsx';
import { DetailList, Timeline, Total } from '../../components/ui/details.tsx';
import { Card, Row, SplitLayout, Stack } from '../../components/ui/layout.tsx';
import { ErrorState, LoadingState } from '../../components/ui/messages.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { ExternalLink, Hint, Quote, TextLink } from '../../components/ui/text.tsx';
import { formatDateTime } from '../../lib/dates.ts';
import { formatMoney } from '../../lib/money.ts';
import { NoteForm, OrderActions } from './OrderActions.tsx';
import { OrderStatusBadge } from './OrderStatus.tsx';
import { orderStepsFor } from './order-permissions.ts';
import { describeEvent, describeItem } from './order-texts.ts';
import { orderQuery } from './orders.api.ts';

const MISSING = 'No existe un pedido con esta dirección.';

/** One order: what was asked, by whom and what was done about it. */
export function OrderPage({
    id,
    user
}: {
    readonly id: string;
    readonly user: CurrentUserResponse;
}) {
    const { data: order, error, isPending, refetch } = useQuery(orderQuery({ id }));
    const back = <TextLink to="/pedidos/">Volver a los pedidos</TextLink>;
    if (order === undefined) {
        return (
            <>
                <PageHeader title="Pedido" back={back} />
                {isPending ? (
                    <LoadingState />
                ) : (
                    <ErrorState
                        error={error}
                        overrides={{ not_found: MISSING, validation_failed: MISSING }}
                        onRetry={() => void refetch()}
                    />
                )}
            </>
        );
    }
    const steps = orderStepsFor({ user, order });
    return (
        <>
            <PageHeader
                title={order.reference}
                back={back}
                description={
                    <Row>
                        <OrderStatusBadge order={order} />
                        <span>
                            {SITE_LABELS[order.site]}, {formatDateTime({ value: order.createdAt })}
                        </span>
                    </Row>
                }
                action={<OrderActions order={order} steps={steps} />}
            />
            <SplitLayout aside={<Customer order={order} />}>
                <Products order={order} />
                {order.message !== null && (
                    <Card title="Mensaje del cliente">
                        <Quote>{order.message}</Quote>
                    </Card>
                )}
                <Card title="Historial">
                    <Stack>
                        <Timeline
                            items={order.events.map((event) => ({
                                id: event.id,
                                title: describeEvent(event),
                                date: formatDateTime({ value: event.createdAt }),
                                content: event.note !== null && <Quote>{event.note}</Quote>
                            }))}
                        />
                        {steps.canAddNote && <NoteForm orderId={order.id} />}
                    </Stack>
                </Card>
            </SplitLayout>
        </>
    );
}

function Products({ order }: { readonly order: OrderAdminDetail }) {
    return (
        <Card title="Productos">
            <DataTable
                caption="Productos del pedido"
                rows={order.items}
                columns={[
                    {
                        header: 'Producto',
                        kind: 'title',
                        cell: ({ snapshot }) => snapshot.productName
                    },
                    {
                        header: 'Elección',
                        cell: (item) => (
                            <>
                                {describeItem({ item }).join('. ') || 'Sin opciones'}
                                {item.notes !== null && <Quote>{`Nota: ${item.notes}`}</Quote>}
                                {item.isSpecial && (
                                    <Row>
                                        <Badge tone="warning">Combinación para consultar</Badge>
                                    </Row>
                                )}
                            </>
                        )
                    },
                    { header: 'Cantidad', kind: 'number', cell: ({ quantity }) => quantity },
                    {
                        header: 'Precio unitario',
                        kind: 'number',
                        cell: ({ unitPriceAmount: amount, currency }) =>
                            amount === null || currency === null
                                ? 'Sin precio'
                                : formatMoney({ amount, currency })
                    }
                ]}
            />
            {order.referenceTotals.length > 0 ? (
                <Total
                    label="Total de referencia"
                    values={order.referenceTotals.map(formatMoney)}
                    hint={
                        order.hasUnpricedItems
                            ? 'Es parcial: hay productos sin precio. El vendedor confirma el final.'
                            : 'Con los precios del día del pedido. El vendedor confirma el final.'
                    }
                />
            ) : (
                <Hint>El pedido no tiene precios de referencia.</Hint>
            )}
        </Card>
    );
}

function Customer({ order }: { readonly order: OrderAdminDetail }) {
    return (
        <>
            <Card title="Cliente">
                <DetailList
                    items={[
                        { label: 'Nombre', value: order.customerName },
                        { label: 'Tipo', value: CUSTOMER_TYPE_LABELS[order.customerType] },
                        { label: 'Empresa', value: order.companyName },
                        { label: 'CUIT', value: order.taxId },
                        {
                            label: 'Correo',
                            value: (
                                <ExternalLink href={`mailto:${order.customerEmail}`}>
                                    {order.customerEmail}
                                </ExternalLink>
                            )
                        },
                        {
                            label: 'Teléfono',
                            value: (
                                <ExternalLink
                                    href={`tel:${order.customerPhone.replaceAll(/[^\d+]/g, '')}`}
                                >
                                    {order.customerPhone}
                                </ExternalLink>
                            )
                        },
                        { label: 'Localidad', value: order.customerLocality },
                        { label: 'Dirección de obra', value: order.projectAddress }
                    ]}
                />
            </Card>
            <Card title="Seguimiento">
                <DetailList
                    items={[
                        { label: 'Vendedor', value: order.assignee?.name ?? 'Sin asignar' },
                        {
                            label: 'Tomado',
                            value: order.takenAt && formatDateTime({ value: order.takenAt })
                        },
                        {
                            label: 'Cerrado',
                            value: order.closedAt && formatDateTime({ value: order.closedAt })
                        }
                    ]}
                />
            </Card>
        </>
    );
}
