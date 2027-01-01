import { buildPagePath, type CurrentUserResponse } from '@repo/schemas';
import { Controller } from 'react-hook-form';
import { CheckboxField, TextField } from '../../components/ui/fields.tsx';
import { Card, FieldRow, Stack } from '../../components/ui/layout.tsx';
import { NumberField } from '../../components/ui/number-fields.tsx';
import { ContentEditor } from '../content/ContentEditor.tsx';
import { NameFields, OPTIONAL_TEXT } from '../content/form-controls.tsx';
import { MarkdownControl } from '../content/MarkdownControl.tsx';
import { SeoCard } from '../content/SeoCard.tsx';
import { SiteField } from '../content/section-fields.tsx';
import { GalleryCard } from './GalleryCard.tsx';
import { pageAddressHint } from './page-texts.ts';
import { projectSection } from './sections.ts';

/** Creates or edits a finished work. `id` is `null` for a new one. */
export function ProjectPage({
    id,
    user
}: {
    readonly id: string | null;
    readonly user: CurrentUserResponse;
}) {
    return (
        <ContentEditor
            id={id}
            section={projectSection}
            user={user}
            below={(input) => <GalleryCard api={projectSection.api} {...input} />}
        >
            {({ form, row, isDisabled }) => {
                const { register, control, formState } = form;
                const { errors } = formState;
                return (
                    <>
                        <Card title="Datos">
                            <Stack>
                                <NameFields
                                    form={form}
                                    name="title"
                                    slug="slug"
                                    isNew={row === null}
                                    slugLabel="Dirección"
                                    slugHint={pageAddressHint({
                                        path: buildPagePath({ kind: 'project', slug: 'nombre' })
                                    })}
                                />
                                <SiteField control={control} name="site" isNew={row === null} />
                                <FieldRow>
                                    <TextField
                                        label="Lugar"
                                        hint="Opcional."
                                        autoComplete="off"
                                        error={errors.location?.message}
                                        {...register('location', OPTIONAL_TEXT)}
                                    />
                                    <Controller
                                        control={control}
                                        name="year"
                                        render={({ field, fieldState }) => (
                                            <NumberField
                                                label="Año"
                                                hint="Opcional."
                                                decimals={0}
                                                error={fieldState.error?.message}
                                                value={field.value ?? null}
                                                onChange={field.onChange}
                                            />
                                        )}
                                    />
                                </FieldRow>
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
                                <TextField
                                    label="Dirección en el sitio anterior"
                                    hint="Opcional. Sirve para preparar las redirecciones."
                                    spellCheck={false}
                                    error={errors.legacyUrl?.message}
                                    {...register('legacyUrl', OPTIONAL_TEXT)}
                                />
                            </Stack>
                        </Card>
                        <SeoCard form={form} kind="project" name="title" texts={['description']} />
                    </>
                );
            }}
        </ContentEditor>
    );
}
