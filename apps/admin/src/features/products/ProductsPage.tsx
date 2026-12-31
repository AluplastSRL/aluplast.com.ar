import {
    type CurrentUserResponse,
    type ProductAdminListItem,
    PUBLICATION_STATUSES,
    SITE_LABELS,
    SITES,
    siteSchema
} from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { z } from 'zod';
import { ActionsMenu } from '../../components/ui/ActionsMenu.tsx';
import { Button } from '../../components/ui/Button.tsx';
import type { Column } from '../../components/ui/DataTable.tsx';
import { SelectField } from '../../components/ui/fields.tsx';
import { ListPanel } from '../../components/ui/ListPanel.tsx';
import { FilterBar, Stack } from '../../components/ui/layout.tsx';
import { Thumbnail } from '../../components/ui/media.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { SearchField } from '../../components/ui/SearchField.tsx';
import { TextLink } from '../../components/ui/text.tsx';
import { PUBLICATION_STATUS_LABELS } from '../../lib/labels.ts';
import { categorySection, lineSection } from '../catalog/sections.ts';
import { contentFilterFields, toContentQuery } from '../content/content.api.ts';
import { ACTION_LABELS, DANGEROUS_ACTIONS } from '../content/content-section.ts';
import { useContentAction } from '../content/use-content-action.tsx';
import { PRODUCT_ACTIONS } from './product-actions.ts';
import { categoryOptions } from './product-parts.ts';
import { productsQuery } from './products.api.ts';
import { SiteStatuses } from './SiteStatuses.tsx';

const id = z.uuid().optional().catch(undefined);

/** Filters of the list, as they appear in the address. */
export const productFiltersSchema = z.object({
    ...contentFilterFields,
    sitio: siteSchema.optional().catch(undefined),
    categoria: id,
    linea: id
});
type ProductFilters = z.infer<typeof productFiltersSchema>;

const COLUMNS: readonly Column<ProductAdminListItem>[] = [
    {
        header: 'Nombre',
        kind: 'title',
        cell: ({ id: productId, name }) => (
            <TextLink to="/catalogo/productos/$id/" params={{ id: productId }}>
                {name}
            </TextLink>
        )
    },
    {
        header: 'Foto',
        cell: ({ cover }) => (cover === null ? 'Sin foto' : <Thumbnail url={cover.url} />)
    },
    { header: 'Sitios', cell: (row) => <SiteStatuses {...row} /> }
];

/** Products of both sites, with their filters and their trash. */
export function ProductsPage({
    user,
    filters,
    onFilter
}: {
    readonly user: CurrentUserResponse;
    readonly filters: ProductFilters;
    /** Receives only what changed. The list goes back to its first page. */
    readonly onFilter: (changes: ProductFilters) => void;
}) {
    const { sitio: site, categoria: categoryId, linea: lineId } = filters;
    const navigate = useNavigate();
    const products = useQuery(
        productsQuery({ query: { ...toContentQuery({ filters }), site, categoryId, lineId } })
    );
    const categories = useQuery(categorySection.api.allQuery());
    const lines = useQuery(lineSection.api.allQuery());
    const { start, dialog } = useContentAction({ section: PRODUCT_ACTIONS.target });
    const canWrite = user.permissions.includes('catalog:write');
    const actions: Column<ProductAdminListItem> = {
        header: 'Acciones',
        kind: 'actions',
        cell: (row) => {
            const available = PRODUCT_ACTIONS.available({ row, user });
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
                title="Productos"
                description="Se cargan una vez y se publican en uno o en los dos sitios."
                action={
                    canWrite && (
                        <Button onClick={() => void navigate({ to: '/catalogo/productos/nuevo/' })}>
                            Nuevo producto
                        </Button>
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
                    <SelectField
                        label="Sitio"
                        value={site ?? ''}
                        onChange={({ target }) =>
                            onFilter({
                                sitio: productFiltersSchema.shape.sitio.parse(target.value),
                                // A category belongs to only one site.
                                categoria: undefined
                            })
                        }
                    >
                        <option value="">Todos</option>
                        {SITES.map((value) => (
                            <option key={value} value={value}>
                                {SITE_LABELS[value]}
                            </option>
                        ))}
                    </SelectField>
                    <SelectField
                        label="Categoría"
                        value={categoryId ?? ''}
                        onChange={({ target }) => onFilter({ categoria: id.parse(target.value) })}
                    >
                        <option value="">Todas</option>
                        {SITES.filter((value) => site === undefined || value === site).map(
                            (value) => (
                                <optgroup key={value} label={SITE_LABELS[value]}>
                                    {categoryOptions({
                                        categories: categories.data ?? [],
                                        site: value
                                    }).map((option) => (
                                        <option key={option.id} value={option.id}>
                                            {option.label}
                                        </option>
                                    ))}
                                </optgroup>
                            )
                        )}
                    </SelectField>
                    <SelectField
                        label="Línea"
                        value={lineId ?? ''}
                        onChange={({ target }) => onFilter({ linea: id.parse(target.value) })}
                    >
                        <option value="">Todas</option>
                        {lines.data?.map((line) => (
                            <option key={line.id} value={line.id}>
                                {line.name}
                            </option>
                        ))}
                    </SelectField>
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
                    caption="Productos"
                    query={products}
                    emptyText={
                        filters.estado === 'trash'
                            ? 'La papelera está vacía.'
                            : 'No hay resultados para esta búsqueda.'
                    }
                    onPage={(page) => onFilter({ page })}
                    columns={canWrite ? [...COLUMNS, actions] : COLUMNS}
                />
            </Stack>
            {dialog}
        </>
    );
}
