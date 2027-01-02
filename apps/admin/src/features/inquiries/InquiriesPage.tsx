import {
    INQUIRY_STATUS_LABELS,
    INQUIRY_STATUSES,
    inquiryStatusSchema,
    SITE_LABELS,
    SITES,
    siteSchema
} from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { SelectField } from '../../components/ui/fields.tsx';
import { ListPanel } from '../../components/ui/ListPanel.tsx';
import { FilterBar, Stack } from '../../components/ui/layout.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { SearchField } from '../../components/ui/SearchField.tsx';
import { TextLink } from '../../components/ui/text.tsx';
import { formatDateTime } from '../../lib/dates.ts';
import { InquiryStatusBadge } from './InquiryStatusBadge.tsx';
import { type InquiryFilters, inquiriesQuery } from './inquiries.api.ts';

/** Messages of the contact form of the sites. */
export function InquiriesPage({
    filters,
    onFilter
}: {
    readonly filters: InquiryFilters;
    /** Receives only what changed. The list goes back to its first page. */
    readonly onFilter: (changes: InquiryFilters) => void;
}) {
    const inquiries = useQuery(inquiriesQuery({ filters }));
    return (
        <>
            <PageHeader
                title="Consultas"
                description="Mensajes del formulario de contacto, del más reciente al más antiguo."
            />
            <Stack>
                <FilterBar>
                    <SearchField
                        label="Buscar por persona o mensaje"
                        value={filters.q ?? ''}
                        onSearch={(q) => onFilter({ q: q === '' ? undefined : q })}
                    />
                    <SelectField
                        label="Estado"
                        value={filters.estado ?? ''}
                        onChange={({ target }) =>
                            onFilter({ estado: inquiryStatusSchema.safeParse(target.value).data })
                        }
                    >
                        <option value="">Todos</option>
                        {INQUIRY_STATUSES.map((status) => (
                            <option key={status} value={status}>
                                {INQUIRY_STATUS_LABELS[status]}
                            </option>
                        ))}
                    </SelectField>
                    <SelectField
                        label="Sitio"
                        value={filters.sitio ?? ''}
                        onChange={({ target }) =>
                            onFilter({ sitio: siteSchema.safeParse(target.value).data })
                        }
                    >
                        <option value="">Los dos</option>
                        {SITES.map((site) => (
                            <option key={site} value={site}>
                                {SITE_LABELS[site]}
                            </option>
                        ))}
                    </SelectField>
                </FilterBar>
                <ListPanel
                    caption="Consultas"
                    query={inquiries}
                    emptyText="No hay consultas que coincidan con los filtros."
                    onPage={(page) => onFilter({ page })}
                    columns={[
                        {
                            header: 'Persona',
                            kind: 'title',
                            cell: ({ id, name }) => (
                                <TextLink to="/consultas/$id/" params={{ id }}>
                                    {name}
                                </TextLink>
                            )
                        },
                        {
                            header: 'Fecha',
                            cell: ({ createdAt }) => formatDateTime({ value: createdAt })
                        },
                        { header: 'Sitio', cell: ({ site }) => SITE_LABELS[site] },
                        {
                            header: 'Estado',
                            cell: ({ status }) => <InquiryStatusBadge status={status} />
                        },
                        {
                            header: 'Respondida por',
                            cell: ({ answeredBy }) => answeredBy?.name ?? 'Nadie todavía'
                        }
                    ]}
                />
            </Stack>
        </>
    );
}
