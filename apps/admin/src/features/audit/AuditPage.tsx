import {
    AUDIT_ACTIONS,
    AUDIT_ENTITIES,
    type AuditEventResponse,
    auditActionSchema,
    auditEntitySchema
} from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { Eye } from 'lucide-react';
import { useState } from 'react';
import { Button, IconButton } from '../../components/ui/Button.tsx';
import { SelectField } from '../../components/ui/fields.tsx';
import { ListPanel } from '../../components/ui/ListPanel.tsx';
import { FilterBar, Row, Stack } from '../../components/ui/layout.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { Hint } from '../../components/ui/text.tsx';
import { formatDateTime } from '../../lib/dates.ts';
import { type AuditFilters, auditPeopleQuery, auditQuery } from './audit.api.ts';
import { AUDIT_ACTION_LABELS, AUDIT_ENTITY_LABELS, describeSubject } from './audit-texts.ts';
import { EventDialog } from './EventDialog.tsx';

const byLabel = <TKey extends string>(
    keys: readonly TKey[],
    labels: Readonly<Record<TKey, string>>
) => [...keys].sort((first, second) => labels[first].localeCompare(labels[second], 'es'));

const ENTITIES = byLabel(AUDIT_ENTITIES, AUDIT_ENTITY_LABELS);
const ACTIONS = byLabel(AUDIT_ACTIONS, AUDIT_ACTION_LABELS);

/** Who changed what, most recent first. */
export function AuditPage({
    filters,
    onFilter
}: {
    readonly filters: AuditFilters;
    /** Receives only what changed. The list goes back to its first page. */
    readonly onFilter: (changes: AuditFilters) => void;
}) {
    const events = useQuery(auditQuery({ filters }));
    const people = useQuery(auditPeopleQuery);
    const [open, setOpen] = useState<AuditEventResponse | null>(null);
    return (
        <>
            <PageHeader
                title="Auditoría"
                description="Quién cambió qué y cuándo. No se puede editar ni borrar."
            />
            <Stack>
                <ErrorMessage error={people.error} />
                <FilterBar>
                    <SelectField
                        label="Qué"
                        value={filters.tipo ?? ''}
                        onChange={({ target }) =>
                            onFilter({ tipo: auditEntitySchema.safeParse(target.value).data })
                        }
                    >
                        <option value="">Todo</option>
                        {ENTITIES.map((entity) => (
                            <option key={entity} value={entity}>
                                {AUDIT_ENTITY_LABELS[entity]}
                            </option>
                        ))}
                    </SelectField>
                    <SelectField
                        label="Acción"
                        value={filters.accion ?? ''}
                        onChange={({ target }) =>
                            onFilter({ accion: auditActionSchema.safeParse(target.value).data })
                        }
                    >
                        <option value="">Todas</option>
                        {ACTIONS.map((action) => (
                            <option key={action} value={action}>
                                {AUDIT_ACTION_LABELS[action]}
                            </option>
                        ))}
                    </SelectField>
                    <SelectField
                        label="Quién"
                        value={filters.persona ?? ''}
                        onChange={({ target }) =>
                            onFilter({ persona: target.value === '' ? undefined : target.value })
                        }
                    >
                        <option value="">Todos</option>
                        {filters.persona !== undefined &&
                            !people.data?.some(({ id }) => id === filters.persona) && (
                                <option value={filters.persona}>Otra persona</option>
                            )}
                        {people.data?.map(({ id, name }) => (
                            <option key={id} value={id}>
                                {name}
                            </option>
                        ))}
                    </SelectField>
                </FilterBar>
                {filters.elemento !== undefined && (
                    <Row>
                        <Hint>Se muestra el historial de un solo elemento.</Hint>
                        <Button
                            variant="secondary"
                            onClick={() => onFilter({ elemento: undefined })}
                        >
                            Ver todo
                        </Button>
                    </Row>
                )}
                <ListPanel
                    caption="Auditoría"
                    query={events}
                    emptyText="No hay cambios que coincidan con los filtros."
                    onPage={(page) => onFilter({ page })}
                    columns={[
                        { header: 'Qué', kind: 'title', cell: describeSubject },
                        { header: 'Acción', cell: ({ action }) => AUDIT_ACTION_LABELS[action] },
                        { header: 'Quién', cell: ({ actor }) => actor?.name ?? 'El sistema' },
                        {
                            header: 'Fecha',
                            cell: ({ createdAt }) => formatDateTime({ value: createdAt })
                        },
                        {
                            header: 'Detalle',
                            kind: 'actions',
                            cell: (event) => (
                                <IconButton
                                    label={`Ver el detalle: ${AUDIT_ACTION_LABELS[event.action]}, ${describeSubject(event)}`}
                                    icon={Eye}
                                    onClick={() => setOpen(event)}
                                />
                            )
                        }
                    ]}
                />
            </Stack>
            {open !== null && (
                <EventDialog
                    event={open}
                    onHistory={(elemento) => {
                        setOpen(null);
                        onFilter({
                            elemento,
                            tipo: undefined,
                            accion: undefined,
                            persona: undefined
                        });
                    }}
                    onClose={() => setOpen(null)}
                />
            )}
        </>
    );
}
