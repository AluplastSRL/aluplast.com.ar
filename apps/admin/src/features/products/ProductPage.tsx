import type { CurrentUserResponse, ProductAdminResponse } from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { z } from 'zod';
import { Button } from '../../components/ui/Button.tsx';
import { Card, Row, Stack } from '../../components/ui/layout.tsx';
import { ErrorState, LoadingState } from '../../components/ui/messages.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { type Tab, Tabs } from '../../components/ui/Tabs.tsx';
import { Hint, TextLink } from '../../components/ui/text.tsx';
import { UnsavedChanges } from '../../components/ui/UnsavedChanges.tsx';
import { attributesQuery } from '../catalog/attributes.api.ts';
import type { ContentAction } from '../content/content.api.ts';
import { ACTION_LABELS, DANGEROUS_ACTIONS } from '../content/content-section.ts';
import { useContentAction } from '../content/use-content-action.tsx';
import { AttributesTab } from './AttributesTab.tsx';
import { GeneralTab } from './GeneralTab.tsx';
import { LinesTab } from './LinesTab.tsx';
import { MediaTab } from './MediaTab.tsx';
import { ModelsTab } from './ModelsTab.tsx';
import { PRODUCT_ACTIONS } from './product-actions.ts';
import { productQuery } from './products.api.ts';
import { RelationsTab } from './RelationsTab.tsx';
import { SiteStatuses } from './SiteStatuses.tsx';
import { SitesTab } from './SitesTab.tsx';
import { UnsavedPartsProvider, useUnsavedParts } from './unsaved-parts.tsx';
import { VariantsTab } from './VariantsTab.tsx';

const TAB_IDS = [
    'general',
    'sitios',
    'lineas',
    'modelos',
    'variantes',
    'archivos',
    'filtros',
    'relacionados'
] as const;
type TabId = (typeof TAB_IDS)[number];

/** The open tab is in the address, to share it or go back to it. */
export const productTabSchema = z.object({
    pestana: z.enum(TAB_IDS).optional().catch(undefined)
});

const back = <TextLink to="/catalogo/productos/">Volver a productos</TextLink>;

/** Creates a product with its common data. The rest is added afterwards. */
export function NewProductPage() {
    const navigate = useNavigate();
    return (
        <UnsavedPartsProvider>
            <PageHeader title="Nuevo producto" back={back} />
            <GeneralTab
                product={null}
                isReadOnly={false}
                isPublic={false}
                onCreated={({ id }) =>
                    void navigate({
                        to: '/catalogo/productos/$id/',
                        params: { id },
                        replace: true,
                        ignoreBlocker: true
                    })
                }
            />
            <PageGuard />
        </UnsavedPartsProvider>
    );
}

function PageGuard() {
    return <UnsavedChanges isDirty={useUnsavedParts().size > 0} />;
}

/** Edits a product and everything that belongs to it. */
export function ProductPage({
    id,
    user,
    tab,
    onTab
}: {
    readonly id: string;
    readonly user: CurrentUserResponse;
    readonly tab: TabId | undefined;
    readonly onTab: (tab: TabId) => void;
}) {
    const { data, error, isPending, refetch } = useQuery(productQuery({ id }));
    if (data !== undefined) {
        return (
            <UnsavedPartsProvider>
                <ProductEditor product={data} user={user} tab={tab} onTab={onTab} />
                <PageGuard />
            </UnsavedPartsProvider>
        );
    }
    return (
        <>
            <PageHeader title="Producto" back={back} />
            {isPending ? (
                <LoadingState />
            ) : (
                <ErrorState
                    error={error}
                    overrides={{
                        not_found: 'No existe. Es posible que lo hayan borrado.',
                        validation_failed: 'La dirección de esta página no es válida.'
                    }}
                    onRetry={() => void refetch()}
                />
            )}
        </>
    );
}

function ProductEditor({
    product,
    user,
    tab,
    onTab
}: {
    readonly product: ProductAdminResponse;
    readonly user: CurrentUserResponse;
    readonly tab: TabId | undefined;
    readonly onTab: (tab: TabId) => void;
}) {
    const unsaved = useUnsavedParts();
    const attributes = useQuery(attributesQuery);
    const isInTrash = product.deletedAt !== null;
    const isReadOnly = isInTrash || !user.permissions.includes('catalog:write');
    const isPublic = product.publications.some(({ status }) => status === 'published');
    const props = { product, isReadOnly, isPublic };
    const all: readonly (Tab<TabId> & { readonly isEmpty: boolean })[] = [
        { id: 'general', label: 'General', isEmpty: false, content: <GeneralTab {...props} /> },
        { id: 'sitios', label: 'Sitios', isEmpty: false, content: <SitesTab {...props} /> },
        {
            id: 'lineas',
            label: 'Líneas y colores',
            isEmpty: product.lines.length + product.finishes.length === 0,
            content: <LinesTab {...props} />
        },
        {
            id: 'modelos',
            label: 'Modelos',
            isEmpty: product.models.length === 0,
            content: <ModelsTab {...props} />
        },
        {
            id: 'variantes',
            label: 'Variantes y precios',
            isEmpty: product.variants.length === 0,
            content: <VariantsTab {...props} />
        },
        {
            id: 'archivos',
            label: 'Archivos',
            isEmpty: product.media.length === 0,
            content: <MediaTab {...props} />
        },
        {
            id: 'filtros',
            label: 'Filtros',
            isEmpty: product.attributes.length === 0,
            content:
                attributes.data === undefined ? (
                    attributes.isPending ? (
                        <LoadingState />
                    ) : (
                        <ErrorState
                            error={attributes.error}
                            onRetry={() => void attributes.refetch()}
                        />
                    )
                ) : (
                    <AttributesTab {...props} attributes={attributes.data} />
                )
        },
        {
            id: 'relacionados',
            label: 'Relacionados',
            isEmpty: product.relations.length === 0,
            content: <RelationsTab {...props} />
        }
    ];
    // Who only looks does not need the empty ones, nor anybody the filters if none exists.
    const tabs = all
        .filter(({ isEmpty }) => !isReadOnly || !isEmpty)
        .filter(({ id }) => id !== 'filtros' || attributes.data?.length !== 0)
        .map((one) => ({
            ...one,
            hasChanges: [...unsaved].some(
                (part) => part === one.id || part.startsWith(`${one.id}-`)
            )
        }));
    const current = tabs.find(({ id }) => id === tab)?.id ?? 'general';
    return (
        <>
            <PageHeader
                title={product.name}
                back={back}
                description={
                    <SiteStatuses
                        publications={product.publications}
                        deletedAt={product.deletedAt}
                    />
                }
            />
            <Stack>
                {isInTrash && <Hint>No se puede modificar mientras esté en la papelera.</Hint>}
                <Tabs label="Partes del producto" value={current} tabs={tabs} onChange={onTab} />
                <ProductActions product={product} user={user} hasChanges={unsaved.size > 0} />
            </Stack>
        </>
    );
}

function ProductActions({
    product,
    user,
    hasChanges
}: {
    readonly product: ProductAdminResponse;
    readonly user: CurrentUserResponse;
    readonly hasChanges: boolean;
}) {
    const navigate = useNavigate();
    const { start, isBusy, dialog } = useContentAction({
        section: PRODUCT_ACTIONS.target,
        onDone: (action) => {
            if (action === 'purge') {
                void navigate({ to: '/catalogo/productos/', ignoreBlocker: true });
            }
        }
    });
    const actions: readonly ContentAction[] = PRODUCT_ACTIONS.available({ row: product, user });
    if (actions.length === 0) return null;
    return (
        <Card title="Acciones">
            <Stack>
                {hasChanges && <Hint>Guarde los cambios antes de usar estas acciones.</Hint>}
                <Row>
                    {actions.map((action) => (
                        <Button
                            key={action}
                            variant={DANGEROUS_ACTIONS.has(action) ? 'danger' : 'secondary'}
                            disabled={isBusy || hasChanges}
                            onClick={() => start({ action, row: product })}
                        >
                            {ACTION_LABELS[action]}
                        </Button>
                    ))}
                </Row>
            </Stack>
            {dialog}
        </Card>
    );
}
