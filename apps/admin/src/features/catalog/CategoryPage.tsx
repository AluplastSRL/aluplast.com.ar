import {
    buildPagePath,
    type CategoryAdminResponse,
    type CategoryInsert,
    type CurrentUserResponse,
    SITE_LABELS,
    SITES
} from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { Controller, useWatch } from 'react-hook-form';
import { CheckboxField, SelectField } from '../../components/ui/fields.tsx';
import { Card, Stack } from '../../components/ui/layout.tsx';
import { ContentEditor, type ContentFields } from '../content/ContentEditor.tsx';
import { NameFields } from '../content/form-controls.tsx';
import { MarkdownControl } from '../content/MarkdownControl.tsx';
import { SeoCard } from '../content/SeoCard.tsx';
import { ImageControl } from '../content/section-fields.tsx';
import { CategoryFiltersCard } from './CategoryFiltersCard.tsx';
import { possibleParents } from './category-groups.ts';
import { categorySection } from './sections.ts';

type Fields = ContentFields<CategoryAdminResponse, CategoryInsert>;

/** Creates or edits a category. `id` is `null` for a new one. */
export function CategoryPage({
    id,
    user
}: {
    readonly id: string | null;
    readonly user: CurrentUserResponse;
}) {
    const all = useQuery(categorySection.api.allQuery());
    return (
        <ContentEditor
            id={id}
            section={categorySection}
            user={user}
            hiddenReason={({ parentId }) => {
                if (parentId === null || all.data === undefined) return null;
                const parent = all.data.find((row) => row.id === parentId);
                if (parent?.status === 'published') return null;
                return 'Está publicada, pero no se ve en el sitio porque la categoría que la contiene no está publicada.';
            }}
            side={({ form, isDisabled }) => (
                <Card title="Foto">
                    <ImageControl
                        control={form.control}
                        name="coverMediaId"
                        label="Portada"
                        isDisabled={isDisabled}
                    />
                </Card>
            )}
            below={({ row, isReadOnly, onDirty }) => (
                <CategoryFiltersCard id={row.id} isReadOnly={isReadOnly} onDirty={onDirty} />
            )}
        >
            {(fields) => <CategoryFields {...fields} />}
        </ContentEditor>
    );
}

function CategoryFields({ form, row, isDisabled }: Fields) {
    const { register, control, setValue, formState } = form;
    const { errors } = formState;
    const site = useWatch({ control, name: 'site' });
    const all = useQuery(categorySection.api.allQuery());
    const rows = all.data ?? [];
    const parents = possibleParents({ rows, site, id: row?.id ?? null });
    const hasChildren = row !== null && rows.some(({ parentId }) => parentId === row.id);
    return (
        <>
            <Card title="Datos">
                <Stack>
                    <NameFields
                        form={form}
                        name="name"
                        slug="slug"
                        isNew={row === null}
                        slugLabel="Dirección"
                        slugHint={`Último tramo de la página: ${buildPagePath({ kind: 'category', slug: 'nombre' })}. Si ya se publicó, la dirección anterior redirige a la nueva.`}
                    />
                    <SelectField
                        label="Sitio"
                        hint={
                            row === null ? 'No se puede cambiar después.' : 'No se puede cambiar.'
                        }
                        disabled={row !== null}
                        error={errors.site?.message}
                        value={site}
                        onChange={({ target }) => {
                            const chosen = SITES.find((value) => value === target.value);
                            if (chosen === undefined) return;
                            setValue('site', chosen, { shouldDirty: true });
                            // A category only goes inside another one of its site.
                            setValue('parentId', null, { shouldDirty: true });
                        }}
                    >
                        {SITES.map((value) => (
                            <option key={value} value={value}>
                                {SITE_LABELS[value]}
                            </option>
                        ))}
                    </SelectField>
                    <Controller
                        control={control}
                        name="parentId"
                        render={({ field, fieldState }) => (
                            <SelectField
                                label="Dentro de"
                                hint={
                                    hasChildren
                                        ? 'Tiene categorías adentro, por eso no puede ir dentro de otra.'
                                        : undefined
                                }
                                disabled={hasChildren}
                                error={fieldState.error?.message}
                                ref={field.ref}
                                value={field.value ?? ''}
                                onBlur={field.onBlur}
                                onChange={({ target }) =>
                                    field.onChange(target.value === '' ? null : target.value)
                                }
                            >
                                <option value="">Ninguna: es de primer nivel</option>
                                {typeof field.value === 'string' &&
                                    !parents.some(({ id }) => id === field.value) && (
                                        <option value={field.value}>
                                            {all.isPending ? 'Cargando…' : 'Otra categoría'}
                                        </option>
                                    )}
                                {parents.map(({ id, name }) => (
                                    <option key={id} value={id}>
                                        {name}
                                    </option>
                                ))}
                            </SelectField>
                        )}
                    />
                    <CheckboxField
                        label="Destacar en la portada del sitio"
                        {...register('isFeatured')}
                    />
                    <MarkdownControl
                        control={control}
                        name="description"
                        label="Descripción"
                        isDisabled={isDisabled}
                    />
                </Stack>
            </Card>
            <SeoCard form={form} kind="category" name="name" texts={['description']} />
        </>
    );
}
