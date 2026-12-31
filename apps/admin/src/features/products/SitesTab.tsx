import {
    buildPagePath,
    type ProductAdminResponse,
    type ProductPublicationAdminResponse,
    type ProductPublicationInsert,
    productPublicationInsertSchema,
    SITE_LABELS,
    SITES,
    type Site
} from '@repo/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { Button, IconButton } from '../../components/ui/Button.tsx';
import {
    CheckboxField,
    FieldGroup,
    SelectField,
    TextAreaField,
    TextField
} from '../../components/ui/fields.tsx';
import { Card, Form, Row, Stack } from '../../components/ui/layout.tsx';
import { ConfirmDialog } from '../../components/ui/Modal.tsx';
import { ErrorMessage, useNotify } from '../../components/ui/messages.tsx';
import { NumberField } from '../../components/ui/number-fields.tsx';
import { SortableList } from '../../components/ui/SortableList.tsx';
import { Hint } from '../../components/ui/text.tsx';
import { describeError } from '../../lib/api-error.ts';
import { formResolver } from '../../lib/form-messages.ts';
import { toSlug } from '../../lib/slug.ts';
import { categorySection } from '../catalog/sections.ts';
import { ContentStatus } from '../content/ContentStatus.tsx';
import { saveLabel } from '../content/DraftActions.tsx';
import { OPTIONAL_TEXT } from '../content/form-controls.tsx';
import { useSaveForm } from '../content/use-save-form.ts';
import { categoryOptions } from './product-parts.ts';
import {
    addPublication,
    productQuery,
    runPublicationAction,
    updatePublication,
    useStoreProduct
} from './products.api.ts';
import { useReportUnsaved } from './unsaved-parts.tsx';

const MAX_CATEGORIES = 20;

const resolver = formResolver({ schema: productPublicationInsertSchema });

/** Presence of the product in each site. */
export function SitesTab({
    product,
    isReadOnly
}: {
    readonly product: ProductAdminResponse;
    readonly isReadOnly: boolean;
}) {
    return (
        <Stack>
            {SITES.map((site) => (
                <SiteCard key={site} product={product} site={site} isReadOnly={isReadOnly} />
            ))}
        </Stack>
    );
}

function SiteCard({
    product,
    site,
    isReadOnly
}: {
    readonly product: ProductAdminResponse;
    readonly site: Site;
    readonly isReadOnly: boolean;
}) {
    const [isAdding, setIsAdding] = useState(false);
    const publication = product.publications.find((row) => row.site === site) ?? null;
    if (publication === null && !isAdding) {
        return (
            <Card
                title={SITE_LABELS[site]}
                action={
                    !isReadOnly && (
                        <Button variant="secondary" onClick={() => setIsAdding(true)}>
                            Agregar a este sitio
                        </Button>
                    )
                }
            >
                <Hint>El producto no está en este sitio.</Hint>
            </Card>
        );
    }
    return (
        <Card
            title={SITE_LABELS[site]}
            action={
                publication !== null && (
                    <ContentStatus
                        row={{ status: publication.status, deletedAt: product.deletedAt }}
                    />
                )
            }
        >
            <PublicationForm
                product={product}
                site={site}
                publication={publication}
                isReadOnly={isReadOnly}
                onClose={() => setIsAdding(false)}
            />
        </Card>
    );
}

function PublicationForm({
    product,
    site,
    publication,
    isReadOnly,
    onClose
}: {
    readonly product: ProductAdminResponse;
    readonly site: Site;
    readonly publication: ProductPublicationAdminResponse | null;
    readonly isReadOnly: boolean;
    readonly onClose: () => void;
}) {
    const { id } = product;
    const queryClient = useQueryClient();
    const store = useStoreProduct();
    const notify = useNotify();
    /** Shows the product of an answer and gives its publication in this site. */
    const keep = (saved: ProductAdminResponse): ProductPublicationAdminResponse => {
        store(saved);
        const own = saved.publications.find((row) => row.site === site);
        if (own === undefined) throw new Error('The answer does not have the publication');
        return own;
    };
    const { form, submit, isSaving, error } = useSaveForm<
        ProductPublicationAdminResponse,
        ProductPublicationInsert
    >({
        row: publication,
        resolver,
        toValues: (row) => ({
            site,
            slug: row?.slug ?? toSlug({ text: product.name }),
            categoryIds: row?.categoryIds ?? [],
            isFeatured: row?.isFeatured ?? false,
            position: row?.position ?? 0,
            seoTitle: row?.seoTitle ?? null,
            seoDescription: row?.seoDescription ?? null,
            legacyUrl: row?.legacyUrl ?? null
        }),
        fields: ['slug', 'categoryIds', 'position', 'seoTitle', 'seoDescription', 'legacyUrl'],
        onCreate: async (values) => {
            try {
                return keep(await addPublication({ id, values }));
            } catch (error) {
                // Maybe another person added it to this site: show how it is now.
                void queryClient.invalidateQueries({ queryKey: productQuery({ id }).queryKey });
                throw error;
            }
        },
        onUpdate: async (values) => keep(await updatePublication({ id, site, values })),
        onSaved: () =>
            notify(
                publication === null
                    ? `Se agregó a ${SITE_LABELS[site]}, sin publicar.`
                    : `Se guardaron los datos de ${SITE_LABELS[site]}.`
            )
    });
    const { register, control, formState } = form;
    const { errors, isDirty } = formState;
    const hasChanges = !isReadOnly && (publication === null || isDirty);
    useReportUnsaved({ part: `sitios-${site}`, isDirty: hasChanges });
    return (
        <Stack>
            <Form isDisabled={isReadOnly || isSaving} onSubmit={submit}>
                <Stack>
                    <TextField
                        label="Dirección"
                        autoComplete="off"
                        spellCheck={false}
                        hint={`Último tramo de la página: ${buildPagePath({ kind: 'product', slug: 'nombre' })}. Si ya se publicó, la dirección anterior redirige a la nueva.`}
                        error={errors.slug?.message}
                        {...register('slug')}
                    />
                    <Controller
                        control={control}
                        name="categoryIds"
                        render={({ field, fieldState }) => (
                            <CategoriesField
                                site={site}
                                values={field.value}
                                error={fieldState.error?.message}
                                isDisabled={isReadOnly || isSaving}
                                onChange={field.onChange}
                            />
                        )}
                    />
                    <CheckboxField
                        label="Destacar en la portada del sitio"
                        {...register('isFeatured')}
                    />
                    <Controller
                        control={control}
                        name="position"
                        render={({ field, fieldState }) => (
                            <NumberField
                                label="Orden"
                                decimals={0}
                                hint="Los números más bajos van primero en los listados. Con el mismo número, van por nombre."
                                error={fieldState.error?.message}
                                value={field.value ?? null}
                                onChange={(value) => field.onChange(value ?? Number.NaN)}
                            />
                        )}
                    />
                    <TextField
                        label="Título para buscadores"
                        hint="Opcional. Si queda vacío, se usa el nombre."
                        error={errors.seoTitle?.message}
                        {...register('seoTitle', OPTIONAL_TEXT)}
                    />
                    <TextAreaField
                        label="Resumen para buscadores"
                        hint="Opcional. Si queda vacío, el sitio lo arma con la descripción."
                        rows={3}
                        error={errors.seoDescription?.message}
                        {...register('seoDescription', OPTIONAL_TEXT)}
                    />
                    <TextField
                        label="Dirección en el sitio anterior"
                        hint="Opcional. Sirve para preparar las redirecciones."
                        spellCheck={false}
                        error={errors.legacyUrl?.message}
                        {...register('legacyUrl', OPTIONAL_TEXT)}
                    />
                    <ErrorMessage
                        error={error}
                        overrides={{
                            conflict:
                                'Otro producto de este sitio ya usa esa dirección, quizás en la papelera, u otra persona acaba de agregar este producto al sitio. Revise los datos.'
                        }}
                    />
                    {!isReadOnly && (
                        <Row>
                            <Button type="submit" isBusy={isSaving} disabled={!hasChanges}>
                                {publication === null
                                    ? 'Agregar sin publicar'
                                    : saveLabel({ isPublic: publication.status === 'published' })}
                            </Button>
                            {publication === null && (
                                <Button variant="secondary" onClick={onClose}>
                                    Cancelar
                                </Button>
                            )}
                        </Row>
                    )}
                </Stack>
            </Form>
            {publication !== null && !isReadOnly && (
                <PublicationActions
                    product={product}
                    publication={publication}
                    isBlocked={isDirty || isSaving}
                    onRemoved={onClose}
                />
            )}
        </Stack>
    );
}

/** Categories of one site. The first one is the main one. */
function CategoriesField({
    site,
    values,
    error,
    isDisabled,
    onChange
}: {
    readonly site: Site;
    readonly values: readonly string[];
    readonly error: string | undefined;
    readonly isDisabled: boolean;
    readonly onChange: (values: readonly string[]) => void;
}) {
    const all = useQuery(categorySection.api.allQuery());
    const options = categoryOptions({ categories: all.data ?? [], site });
    const available = options.filter(({ id }) => !values.includes(id));
    const nameOf = (id: string): string =>
        options.find((option) => option.id === id)?.label ??
        (all.isPending ? 'Cargando…' : 'Categoría en la papelera');
    return (
        <FieldGroup
            label="Categorías"
            hint="La primera es la principal: es la que se muestra en el recorrido de la página."
            error={error}
        >
            <ErrorMessage error={all.error} />
            {values.length === 0 ? (
                <Hint>Sin categoría, no aparece al recorrer las categorías del sitio.</Hint>
            ) : (
                <SortableList
                    label={`Categorías en ${SITE_LABELS[site]}`}
                    isDisabled={isDisabled}
                    onSort={onChange}
                    items={values.map((id) => ({
                        id,
                        label: nameOf(id),
                        actions: isDisabled ? undefined : (
                            <IconButton
                                label={`Quitar ${nameOf(id)}`}
                                icon={Trash2}
                                onClick={() => onChange(values.filter((value) => value !== id))}
                            />
                        )
                    }))}
                />
            )}
            {!isDisabled && values.length < MAX_CATEGORIES && (
                <SelectField
                    label="Agregar una categoría"
                    value=""
                    disabled={available.length === 0}
                    onChange={({ target }) => {
                        if (target.value !== '') onChange([...values, target.value]);
                    }}
                >
                    <option value="">Elija una categoría</option>
                    {available.map(({ id, label }) => (
                        <option key={id} value={id}>
                            {label}
                        </option>
                    ))}
                </SelectField>
            )}
        </FieldGroup>
    );
}

/** Publishes, hides or takes the product out of a site. */
function PublicationActions({
    product: { id, name },
    publication: { site, status },
    isBlocked,
    onRemoved
}: {
    readonly product: ProductAdminResponse;
    readonly publication: ProductPublicationAdminResponse;
    readonly isBlocked: boolean;
    readonly onRemoved: () => void;
}) {
    const store = useStoreProduct();
    const notify = useNotify();
    const [asking, setAsking] = useState<'archive' | 'remove' | null>(null);
    const label = SITE_LABELS[site];
    const run = useMutation({
        mutationFn: (action: 'publish' | 'archive' | 'remove') =>
            runPublicationAction({ id, site, action }),
        onSuccess: (saved, action) => {
            if (action === 'remove') onRemoved();
            store(saved);
            setAsking(null);
            const done = {
                publish: 'Se publicó en',
                archive: 'Se archivó en',
                remove: 'Se quitó de'
            };
            notify(`${done[action]} ${label}.`);
        },
        onError: (error, action) => {
            if (action === 'publish') notify(describeError({ error }));
        }
    });
    const ask = (action: 'archive' | 'remove'): void => {
        run.reset();
        setAsking(action);
    };
    return (
        <Stack>
            {isBlocked && <Hint>Guarde los cambios antes de usar estas acciones.</Hint>}
            <Row>
                {status === 'published' ? (
                    <Button
                        variant="secondary"
                        disabled={isBlocked || run.isPending}
                        onClick={() => ask('archive')}
                    >
                        {`Archivar en ${label}`}
                    </Button>
                ) : (
                    <>
                        <Button
                            variant="secondary"
                            disabled={isBlocked || run.isPending}
                            onClick={() => run.mutate('publish')}
                        >
                            {`Publicar en ${label}`}
                        </Button>
                        <Button
                            variant="danger"
                            disabled={isBlocked || run.isPending}
                            onClick={() => ask('remove')}
                        >
                            {`Quitar de ${label}`}
                        </Button>
                    </>
                )}
            </Row>
            {asking !== null && (
                <ConfirmDialog
                    title={
                        asking === 'archive'
                            ? `¿Archivar «${name}» en ${label}?`
                            : `¿Quitar «${name}» de ${label}?`
                    }
                    description={
                        asking === 'archive'
                            ? 'Deja de verse en ese sitio. Se puede volver a publicar.'
                            : 'Se borran su dirección, sus categorías y sus datos para buscadores en ese sitio. Si la página ya se había publicado, las redirecciones que llegan a ella dejan de funcionar.'
                    }
                    confirmLabel={asking === 'archive' ? 'Archivar' : 'Quitar'}
                    isDangerous={asking === 'remove'}
                    isBusy={run.isPending}
                    error={run.error}
                    onConfirm={() => run.mutate(asking)}
                    onClose={() => setAsking(null)}
                />
            )}
        </Stack>
    );
}
