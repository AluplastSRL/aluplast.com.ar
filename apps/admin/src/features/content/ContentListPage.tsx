import { type CurrentUserResponse, PUBLICATION_STATUSES } from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import type { FieldValues } from 'react-hook-form';
import { ActionsMenu } from '../../components/ui/ActionsMenu.tsx';
import { Button } from '../../components/ui/Button.tsx';
import type { Column } from '../../components/ui/DataTable.tsx';
import { SelectField } from '../../components/ui/fields.tsx';
import { ListPanel } from '../../components/ui/ListPanel.tsx';
import { FilterBar, Row, Stack } from '../../components/ui/layout.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { SearchField } from '../../components/ui/SearchField.tsx';
import { TextLink } from '../../components/ui/text.tsx';
import { PUBLICATION_STATUS_LABELS } from '../../lib/labels.ts';
import { ContentStatus } from './ContentStatus.tsx';
import {
    type ContentFilters,
    type ContentRow,
    contentFilterFields,
    type QueryFilters
} from './content.api.ts';
import {
    ACTION_LABELS,
    type ContentSection,
    contentActions,
    DANGEROUS_ACTIONS
} from './content-section.ts';
import { OrderDialog, type OrderGroup } from './OrderDialog.tsx';
import { useContentAction } from './use-content-action.tsx';

/** List of one kind of content, with its filters, its trash and its order. */
export function ContentListPage<TRow extends ContentRow, TValues extends FieldValues>({
    section,
    user,
    filters,
    extra,
    extraFilters,
    columns,
    toGroups,
    onFilter
}: {
    readonly section: ContentSection<TRow, TValues>;
    readonly user: CurrentUserResponse;
    readonly filters: ContentFilters;
    /** Filters that only this kind of content has, as the API expects them. */
    readonly extra?: QueryFilters;
    readonly extraFilters?: ReactNode;
    readonly columns: readonly Column<TRow>[];
    /** Lists that are sorted apart from each other. Without it, nobody chooses the order. */
    readonly toGroups?: (rows: readonly TRow[]) => readonly OrderGroup[];
    /** Receives only what changed. The list goes back to its first page. */
    readonly onFilter: (changes: ContentFilters) => void;
}) {
    const { api, texts, path, permissions } = section;
    const rows = useQuery(api.listQuery({ filters, extra }));
    const navigate = useNavigate();
    const [isSorting, setIsSorting] = useState(false);
    const { start, dialog } = useContentAction({ section });
    const canWrite = user.permissions.includes(permissions.write);
    const title: Column<TRow> = {
        header: texts.nameHeader ?? 'Nombre',
        kind: 'title',
        cell: ({ id, name }) => (
            <TextLink to={`${path}$id/`} params={{ id }}>
                {name}
            </TextLink>
        )
    };
    const status: Column<TRow> = { header: 'Estado', cell: (row) => <ContentStatus row={row} /> };
    const actions: Column<TRow> = {
        header: 'Acciones',
        kind: 'actions',
        cell: (row) => {
            const available = contentActions({ row, user, permissions });
            if (available.length === 0) return null;
            return (
                <ActionsMenu
                    label={`Acciones de ${row.name}`}
                    actions={available.map((action) => ({
                        label: ACTION_LABELS[action],
                        isDangerous: DANGEROUS_ACTIONS.has(action),
                        onSelect: () => start({ action, row })
                    }))}
                />
            );
        }
    };
    return (
        <>
            <PageHeader
                title={texts.title}
                description={texts.description}
                action={
                    canWrite && (
                        <Row>
                            {toGroups !== undefined && (
                                <Button variant="secondary" onClick={() => setIsSorting(true)}>
                                    Ordenar
                                </Button>
                            )}
                            <Button onClick={() => void navigate({ to: `${path}nueva/` })}>
                                {texts.create}
                            </Button>
                        </Row>
                    )
                }
            />
            <Stack>
                <FilterBar>
                    <SearchField
                        label="Buscar"
                        value={filters.q ?? ''}
                        onSearch={(q) => onFilter({ q: q === '' ? undefined : q })}
                    />
                    {extraFilters}
                    <SelectField
                        label="Estado"
                        value={filters.estado ?? ''}
                        onChange={({ target }) =>
                            onFilter({ estado: contentFilterFields.estado.parse(target.value) })
                        }
                    >
                        <option value="">Todos</option>
                        {PUBLICATION_STATUSES.map((value) => (
                            <option key={value} value={value}>
                                {PUBLICATION_STATUS_LABELS[value]}
                            </option>
                        ))}
                        <option value="trash">Papelera</option>
                    </SelectField>
                </FilterBar>
                <ListPanel
                    caption={texts.title}
                    query={rows}
                    emptyText={
                        filters.estado === 'trash'
                            ? 'La papelera está vacía.'
                            : 'No hay resultados para esta búsqueda.'
                    }
                    onPage={(page) => onFilter({ page })}
                    columns={[title, ...columns, status, ...(canWrite ? [actions] : [])]}
                />
            </Stack>
            {dialog}
            {isSorting && toGroups !== undefined && (
                <OrderDialog
                    query={api.allQuery()}
                    invalidates={api.key}
                    toGroups={toGroups}
                    onSave={api.reorder}
                    onClose={() => setIsSorting(false)}
                />
            )}
        </>
    );
}
