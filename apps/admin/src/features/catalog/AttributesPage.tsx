import type { AttributeAdminResponse, CurrentUserResponse } from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { ListPanel } from '../../components/ui/ListPanel.tsx';
import { Row } from '../../components/ui/layout.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { TextLink } from '../../components/ui/text.tsx';
import { ATTRIBUTE_TYPE_LABELS } from '../../lib/labels.ts';
import { OrderDialog } from '../content/OrderDialog.tsx';
import { ATTRIBUTES_KEY, attributesQuery, reorderAttributes } from './attributes.api.ts';

const toPage = (items: AttributeAdminResponse[]) => ({
    items,
    total: items.length,
    page: 1,
    pageSize: Math.max(items.length, 1)
});

const describeValues = ({ type, unit, options }: AttributeAdminResponse): string => {
    if (type !== 'option') return unit ?? ATTRIBUTE_TYPE_LABELS[type];
    return options.map(({ name }) => name).join(', ') || 'Sin opciones';
};

/** Characteristics of the products, which can be used as filters. */
export function AttributesPage({ user }: { readonly user: CurrentUserResponse }) {
    const attributes = useQuery({ ...attributesQuery, select: toPage });
    const navigate = useNavigate();
    const [isSorting, setIsSorting] = useState(false);
    return (
        <>
            <PageHeader
                title="Atributos"
                description="Características de los productos, como el tipo de apertura. Sirven para filtrar."
                action={
                    user.permissions.includes('catalog:write') && (
                        <Row>
                            <Button variant="secondary" onClick={() => setIsSorting(true)}>
                                Ordenar
                            </Button>
                            <Button
                                onClick={() => void navigate({ to: '/catalogo/atributos/nueva/' })}
                            >
                                Nuevo atributo
                            </Button>
                        </Row>
                    )
                }
            />
            <ListPanel
                caption="Atributos"
                query={attributes}
                emptyText="Todavía no hay atributos."
                onPage={() => undefined}
                columns={[
                    {
                        header: 'Nombre',
                        kind: 'title',
                        cell: ({ id, name }) => (
                            <TextLink to="/catalogo/atributos/$id/" params={{ id }}>
                                {name}
                            </TextLink>
                        )
                    },
                    { header: 'Tipo', cell: ({ type }) => ATTRIBUTE_TYPE_LABELS[type] },
                    { header: 'Valores', cell: describeValues },
                    { header: 'Filtro', cell: ({ isFilterable }) => (isFilterable ? 'Sí' : 'No') }
                ]}
            />
            {isSorting && (
                <OrderDialog
                    query={attributesQuery}
                    invalidates={ATTRIBUTES_KEY}
                    toGroups={(rows) => [
                        {
                            id: 'attributes',
                            label: 'Atributos',
                            items: rows.map(({ id, name }) => ({ id, label: name }))
                        }
                    ]}
                    onSave={reorderAttributes}
                    onClose={() => setIsSorting(false)}
                />
            )}
        </>
    );
}
