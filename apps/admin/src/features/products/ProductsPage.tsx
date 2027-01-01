import {
    type CurrentUserResponse,
    type ProductAdminListItem,
    PUBLICATION_STATUSES,
    SITE_LABELS,
    SITES
} from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { Button } from '../../components/ui/Button.tsx';
import type { Column } from '../../components/ui/DataTable.tsx';
import { SelectField } from '../../components/ui/fields.tsx';
import { ListPanel } from '../../components/ui/ListPanel.tsx';
import { FilterBar, Stack } from '../../components/ui/layout.tsx';
import { NoPicture, PictureName, Thumbnail } from '../../components/ui/media.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { SearchField } from '../../components/ui/SearchField.tsx';
import { TextLink } from '../../components/ui/text.tsx';
import { PUBLICATION_STATUS_LABELS } from '../../lib/labels.ts';
import { categorySection, lineSection } from '../catalog/sections.ts';
import { contentFilterFields, toContentQuery } from '../content/content.api.ts';
import { SiteFilter } from '../content/site-controls.tsx';
import { useContentAction } from '../content/use-content-action.tsx';
import { ProductMenu } from './ProductMenu.tsx';
import { PRODUCT_ACTIONS } from './product-actions.ts';
import { type ProductFilters, productFiltersSchema } from './product-filters.ts';
import { categoryOptions } from './product-parts.ts';
import { productsQuery } from './products.api.ts';
import { SiteStatuses } from './SiteStatuses.tsx';
import { usePublicationAction } from './use-publication-action.tsx';

const COLUMNS: readonly Column<ProductAdminListItem>[] = [
    {
        header: 'Nombre',
        kind: 'title',
        cell: ({ id: productId, name, cover }) => (
            <PictureName picture={cover === null ? <NoPicture /> : <Thumbnail url={cover.url} />}>
                <TextLink to="/catalogo/productos/$id/" params={{ id: productId }}>
                    {name}
                </TextLink>
            </PictureName>
        )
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
    const siteLines = (lines.data ?? []).filter(
        ({ id, sites }) => site === undefined || sites.includes(site) || id === lineId
    );
    const publication = usePublicationAction();
    const canWrite = user.permissions.includes('catalog:write');
    const actions: Column<ProductAdminListItem> = {
        header: 'Acciones',
        kind: 'actions',
        cell: (row) => (
            <ProductMenu row={row} user={user} onStart={start} onPublication={publication.start} />
        )
    };
    return (
        <>
            <PageHeader
                title="Productos"
                description="Se cargan una vez y se publican en uno o en los dos sitios."
                action={
                    canWrite && (
                        <Button
                            icon={Plus}
                            onClick={() => void navigate({ to: '/catalogo/productos/nuevo/' })}
                        >
                            Nuevo producto
                        </Button>
                    )
                }
            />
            <Stack>
                <SiteFilter
                    value={site}
                    // A category belongs to only one site.
                    onChange={(sitio) => onFilter({ sitio, categoria: undefined })}
                />
                <FilterBar>
                    <SearchField
                        label="Buscar"
                        value={filters.q ?? ''}
                        onSearch={(q) => onFilter({ q: q === '' ? undefined : q })}
                    />
                    <SelectField
                        label="Categoría"
                        value={categoryId ?? ''}
                        onChange={({ target }) =>
                            onFilter({
                                categoria: productFiltersSchema.shape.categoria.parse(target.value)
                            })
                        }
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
                        onChange={({ target }) =>
                            onFilter({
                                linea: productFiltersSchema.shape.linea.parse(target.value)
                            })
                        }
                    >
                        <option value="">Todas</option>
                        {siteLines.map((line) => (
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
                    columns={[...COLUMNS, actions]}
                />
            </Stack>
            {dialog}
            {publication.dialog}
        </>
    );
}
