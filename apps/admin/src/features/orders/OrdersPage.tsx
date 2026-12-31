import {
    ORDER_OUTCOME_LABELS,
    ORDER_OUTCOMES,
    ORDER_STATUS_LABELS,
    ORDER_STATUSES,
    SITE_LABELS,
    SITES
} from '@repo/schemas';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button.tsx';
import { SelectField } from '../../components/ui/fields.tsx';
import { ListPanel } from '../../components/ui/ListPanel.tsx';
import { FilterBar, Row, Stack } from '../../components/ui/layout.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { DateFilter, SearchField } from '../../components/ui/SearchField.tsx';
import { TextLink } from '../../components/ui/text.tsx';
import { formatDateTime } from '../../lib/dates.ts';
import { OrderStatusBadge } from './OrderStatus.tsx';
import {
    assigneesQuery,
    type ExportFormat,
    exportOrders,
    type OrderFilters,
    orderFiltersSchema,
    ordersQuery
} from './orders.api.ts';

const EXPORT_FORMATS: readonly { readonly format: ExportFormat; readonly label: string }[] = [
    { format: 'csv', label: 'Exportar en CSV' },
    { format: 'pdf', label: 'Exportar en PDF' }
];

/** Orders of both sites with their filters. */
export function OrdersPage({
    filters,
    currentUserId,
    canExport,
    onFilter
}: {
    readonly filters: OrderFilters;
    readonly currentUserId: string;
    readonly canExport: boolean;
    readonly onFilter: (filters: OrderFilters) => void;
}) {
    const orders = useQuery(ordersQuery({ filters }));
    const assignees = useQuery(assigneesQuery);
    const download = useMutation({ mutationFn: exportOrders });
    // Somebody who cannot receive orders anymore keeps the ones they had.
    const isOther =
        filters.vendedor !== undefined &&
        !['none', currentUserId].includes(filters.vendedor) &&
        !assignees.data?.some(({ id }) => id === filters.vendedor);
    /** Changes one filter and returns to the first page. */
    const change = (name: keyof OrderFilters, value: string): void => {
        const next = orderFiltersSchema.parse({ ...filters, [name]: value, page: undefined });
        // The failure of an export belongs to the previous filters.
        download.reset();
        // Only a closed order has a result.
        onFilter(next.estado === 'closed' ? next : { ...next, resultado: undefined });
    };
    return (
        <>
            <PageHeader
                title="Pedidos"
                description="Pedidos de los dos sitios, del más reciente al más antiguo."
                action={
                    canExport && (
                        <Row>
                            {EXPORT_FORMATS.map(({ format, label }) => (
                                <Button
                                    key={format}
                                    variant="secondary"
                                    disabled={download.isPending}
                                    isBusy={
                                        download.isPending && download.variables.format === format
                                    }
                                    onClick={() => download.mutate({ filters, format })}
                                >
                                    {label}
                                </Button>
                            ))}
                        </Row>
                    )
                }
            />
            <Stack>
                <ErrorMessage
                    error={download.error}
                    overrides={{
                        validation_failed:
                            'Son demasiados pedidos: hasta 5000 en CSV y 1000 en PDF. Elija un rango de fechas más corto.'
                    }}
                />
                <ErrorMessage error={assignees.error} />
                <FilterBar>
                    <SearchField
                        label="Buscar por referencia o cliente"
                        value={filters.q ?? ''}
                        onSearch={(q) => change('q', q)}
                    />
                    <SelectField
                        label="Estado"
                        value={filters.estado ?? ''}
                        onChange={(event) => change('estado', event.target.value)}
                    >
                        <option value="">Todos</option>
                        {ORDER_STATUSES.map((status) => (
                            <option key={status} value={status}>
                                {ORDER_STATUS_LABELS[status]}
                            </option>
                        ))}
                    </SelectField>
                    {filters.estado === 'closed' && (
                        <SelectField
                            label="Resultado"
                            value={filters.resultado ?? ''}
                            onChange={(event) => change('resultado', event.target.value)}
                        >
                            <option value="">Todos</option>
                            {ORDER_OUTCOMES.map((outcome) => (
                                <option key={outcome} value={outcome}>
                                    {ORDER_OUTCOME_LABELS[outcome]}
                                </option>
                            ))}
                        </SelectField>
                    )}
                    <SelectField
                        label="Vendedor"
                        value={filters.vendedor ?? ''}
                        onChange={(event) => change('vendedor', event.target.value)}
                    >
                        <option value="">Todos</option>
                        <option value="none">Sin asignar</option>
                        <option value={currentUserId}>Yo</option>
                        {isOther && (
                            <option value={filters.vendedor}>
                                {assignees.data === undefined
                                    ? 'Otra persona'
                                    : 'Persona sin acceso'}
                            </option>
                        )}
                        {assignees.data
                            ?.filter(({ id }) => id !== currentUserId)
                            .map(({ id, name }) => (
                                <option key={id} value={id}>
                                    {name}
                                </option>
                            ))}
                    </SelectField>
                    <SelectField
                        label="Sitio"
                        value={filters.sitio ?? ''}
                        onChange={(event) => change('sitio', event.target.value)}
                    >
                        <option value="">Los dos</option>
                        {SITES.map((site) => (
                            <option key={site} value={site}>
                                {SITE_LABELS[site]}
                            </option>
                        ))}
                    </SelectField>
                    <DateFilter
                        label="Desde"
                        max={filters.hasta}
                        value={filters.desde ?? ''}
                        onPick={(day) => change('desde', day)}
                    />
                    <DateFilter
                        label="Hasta"
                        min={filters.desde}
                        value={filters.hasta ?? ''}
                        onPick={(day) => change('hasta', day)}
                    />
                </FilterBar>
                <ListPanel
                    caption="Pedidos"
                    query={orders}
                    emptyText="No hay pedidos que coincidan con los filtros."
                    onPage={(page) => onFilter({ ...filters, page })}
                    columns={[
                        {
                            header: 'Referencia',
                            kind: 'title',
                            cell: ({ id, reference }) => (
                                <TextLink to="/pedidos/$id/" params={{ id }}>
                                    {reference}
                                </TextLink>
                            )
                        },
                        {
                            header: 'Fecha',
                            cell: ({ createdAt }) => formatDateTime({ value: createdAt })
                        },
                        {
                            header: 'Cliente',
                            cell: ({ customerName, companyName }) =>
                                companyName === null
                                    ? customerName
                                    : `${customerName} (${companyName})`
                        },
                        { header: 'Sitio', cell: ({ site }) => SITE_LABELS[site] },
                        {
                            header: 'Productos',
                            kind: 'number',
                            cell: ({ itemCount }) => itemCount
                        },
                        {
                            header: 'Estado',
                            cell: (order) => <OrderStatusBadge order={order} />
                        },
                        {
                            header: 'Vendedor',
                            cell: ({ assignee }) => assignee?.name ?? 'Sin asignar'
                        }
                    ]}
                />
            </Stack>
        </>
    );
}
