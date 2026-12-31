import {
    type CurrentUserResponse,
    REDIRECT_ORIGINS,
    type RedirectAdminResponse,
    redirectOriginSchema
} from '@repo/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ActionsMenu } from '../../components/ui/ActionsMenu.tsx';
import { Button } from '../../components/ui/Button.tsx';
import type { Column } from '../../components/ui/DataTable.tsx';
import { SelectField } from '../../components/ui/fields.tsx';
import { ListPanel } from '../../components/ui/ListPanel.tsx';
import { FilterBar, Stack } from '../../components/ui/layout.tsx';
import { ConfirmDialog } from '../../components/ui/Modal.tsx';
import { useNotify } from '../../components/ui/messages.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { SearchField } from '../../components/ui/SearchField.tsx';
import { Unbroken } from '../../components/ui/text.tsx';
import { REDIRECT_ORIGIN_LABELS } from '../../lib/labels.ts';
import { SiteBadges, SiteFilter } from '../content/site-controls.tsx';
import { RedirectDialog } from './RedirectDialog.tsx';
import {
    deleteRedirect,
    REDIRECTS_KEY,
    type RedirectFilters,
    redirectsQuery
} from './redirects.api.ts';

const COLUMNS: readonly Column<RedirectAdminResponse>[] = [
    {
        header: 'Dirección anterior',
        kind: 'title',
        cell: ({ fromPath }) => <Unbroken>{fromPath}</Unbroken>
    },
    { header: 'Dirección nueva', cell: ({ toPath }) => <Unbroken>{toPath}</Unbroken> },
    { header: 'Sitio', cell: ({ site }) => <SiteBadges sites={[site]} /> },
    { header: 'Origen', cell: ({ origin }) => REDIRECT_ORIGIN_LABELS[origin] },
    { header: 'Nota', cell: ({ note }) => note ?? 'Sin nota' }
];

type Open =
    | { readonly kind: 'new' }
    | { readonly kind: 'edit' | 'delete'; readonly row: RedirectAdminResponse };

/** Old addresses that lead to a new one. */
export function RedirectsPage({
    user,
    filters,
    onFilter
}: {
    readonly user: CurrentUserResponse;
    readonly filters: RedirectFilters;
    /** Receives only what changed. The list goes back to its first page. */
    readonly onFilter: (changes: RedirectFilters) => void;
}) {
    const redirects = useQuery(redirectsQuery({ filters }));
    const [open, setOpen] = useState<Open | null>(null);
    const close = () => setOpen(null);
    const canWrite = user.permissions.includes('redirects:write');
    const actions: Column<RedirectAdminResponse> = {
        header: 'Acciones',
        kind: 'actions',
        cell: (row) => (
            <ActionsMenu
                label={`Acciones de ${row.fromPath}`}
                actions={[
                    {
                        label: 'Editar',
                        icon: Pencil,
                        onSelect: () => setOpen({ kind: 'edit', row })
                    },
                    {
                        label: 'Borrar definitivamente',
                        icon: Trash2,
                        isDangerous: true,
                        onSelect: () => setOpen({ kind: 'delete', row })
                    }
                ]}
            />
        )
    };
    return (
        <>
            <PageHeader
                title="Redirecciones"
                description="Llevan de una dirección vieja a la actual. Las automáticas se crean solas al cambiar la dirección de algo publicado."
                action={
                    canWrite && (
                        <Button icon={Plus} onClick={() => setOpen({ kind: 'new' })}>
                            Nueva redirección
                        </Button>
                    )
                }
            />
            <Stack>
                <SiteFilter value={filters.sitio} onChange={(sitio) => onFilter({ sitio })} />
                <FilterBar>
                    <SearchField
                        label="Buscar"
                        value={filters.q ?? ''}
                        onSearch={(q) => onFilter({ q: q === '' ? undefined : q })}
                    />
                    <SelectField
                        label="Origen"
                        value={filters.origen ?? ''}
                        onChange={({ target }) =>
                            onFilter({ origen: redirectOriginSchema.safeParse(target.value).data })
                        }
                    >
                        <option value="">Todos</option>
                        {REDIRECT_ORIGINS.map((origin) => (
                            <option key={origin} value={origin}>
                                {REDIRECT_ORIGIN_LABELS[origin]}
                            </option>
                        ))}
                    </SelectField>
                </FilterBar>
                <ListPanel
                    caption="Redirecciones"
                    query={redirects}
                    emptyText="No hay resultados para esta búsqueda."
                    onPage={(page) => onFilter({ page })}
                    columns={canWrite ? [...COLUMNS, actions] : COLUMNS}
                />
            </Stack>
            {open?.kind === 'new' && <RedirectDialog row={null} onClose={close} />}
            {open?.kind === 'edit' && <RedirectDialog row={open.row} onClose={close} />}
            {open?.kind === 'delete' && <DeleteDialog row={open.row} onClose={close} />}
        </>
    );
}

function DeleteDialog({
    row,
    onClose
}: {
    readonly row: RedirectAdminResponse;
    readonly onClose: () => void;
}) {
    const queryClient = useQueryClient();
    const notify = useNotify();
    const remove = useMutation({
        mutationFn: deleteRedirect,
        onSuccess: () => {
            notify('Se borró la redirección.');
            onClose();
        },
        onSettled: () => void queryClient.invalidateQueries({ queryKey: REDIRECTS_KEY })
    });
    return (
        <ConfirmDialog
            title={`¿Borrar la redirección de ${row.fromPath}?`}
            description="No se puede deshacer. Quien entre a la dirección anterior va a ver una página de error."
            confirmLabel="Borrar definitivamente"
            isDangerous
            isBusy={remove.isPending}
            error={remove.error}
            onConfirm={() => remove.mutate({ id: row.id })}
            onClose={onClose}
        />
    );
}
