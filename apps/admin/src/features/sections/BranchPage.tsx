import { BRANCH_KINDS, buildPagePath, type CurrentUserResponse } from '@repo/schemas';
import { useController } from 'react-hook-form';
import { SelectField, TextAreaField, TextField } from '../../components/ui/fields.tsx';
import { Card, FieldRow, Stack } from '../../components/ui/layout.tsx';
import { CoordinatesField } from '../../components/ui/value-fields.tsx';
import { BRANCH_KIND_LABELS } from '../../lib/labels.ts';
import { ContentEditor, type ContentFields } from '../content/ContentEditor.tsx';
import { NameFields, OPTIONAL_TEXT } from '../content/form-controls.tsx';
import { MarkdownControl } from '../content/MarkdownControl.tsx';
import { SeoCard } from '../content/SeoCard.tsx';
import { ImageControl } from '../content/section-fields.tsx';
import { pageAddressHint } from './page-texts.ts';
import { branchSection } from './sections.ts';

type Fields = ContentFields<
    Parameters<typeof branchSection.toValues>[0] & object,
    ReturnType<typeof branchSection.toValues>
>;

/** Creates or edits a factory or a showroom. `id` is `null` for a new one. */
export function BranchPage({
    id,
    user
}: {
    readonly id: string | null;
    readonly user: CurrentUserResponse;
}) {
    return (
        <ContentEditor
            id={id}
            section={branchSection}
            user={user}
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
        >
            {(fields) => <BranchFields {...fields} />}
        </ContentEditor>
    );
}

function BranchFields({ form, row, isDisabled }: Fields) {
    const { register, control, formState } = form;
    const { errors } = formState;
    const latitude = useController({ control, name: 'latitude' });
    const longitude = useController({ control, name: 'longitude' });
    return (
        <>
            <Card title="Datos">
                <Stack>
                    <NameFields
                        form={form}
                        name="name"
                        slug="slug"
                        isNew={row === null}
                        slugLabel="Dirección de la página"
                        slugHint={pageAddressHint({
                            path: buildPagePath({ kind: 'branch', slug: 'nombre' })
                        })}
                    />
                    <SelectField label="Tipo" error={errors.kind?.message} {...register('kind')}>
                        {BRANCH_KINDS.map((kind) => (
                            <option key={kind} value={kind}>
                                {BRANCH_KIND_LABELS[kind]}
                            </option>
                        ))}
                    </SelectField>
                    <MarkdownControl
                        control={control}
                        name="description"
                        label="Descripción"
                        isDisabled={isDisabled}
                    />
                </Stack>
            </Card>
            <Card title="Dónde queda">
                <Stack>
                    <TextField
                        label="Calle y número"
                        hint="Opcional."
                        autoComplete="off"
                        error={errors.address?.message}
                        {...register('address', OPTIONAL_TEXT)}
                    />
                    <FieldRow>
                        <TextField
                            label="Localidad"
                            autoComplete="off"
                            error={errors.locality?.message}
                            {...register('locality')}
                        />
                        <TextField
                            label="Provincia"
                            autoComplete="off"
                            error={errors.province?.message}
                            {...register('province')}
                        />
                    </FieldRow>
                    <CoordinatesField
                        label="Coordenadas"
                        hint="Opcional. En Google Maps, haga clic derecho sobre el lugar y copie los dos números."
                        error={errors.latitude?.message ?? errors.longitude?.message}
                        value={{
                            latitude: latitude.field.value ?? null,
                            longitude: longitude.field.value ?? null
                        }}
                        onChange={(place) => {
                            latitude.field.onChange(place.latitude);
                            longitude.field.onChange(place.longitude);
                        }}
                    />
                    <TextField
                        label="Enlace a Google Maps"
                        hint="Opcional."
                        spellCheck={false}
                        error={errors.mapsUrl?.message}
                        {...register('mapsUrl', OPTIONAL_TEXT)}
                    />
                </Stack>
            </Card>
            <Card title="Contacto">
                <Stack>
                    <FieldRow>
                        <TextField
                            label="Teléfono"
                            hint="Opcional."
                            type="tel"
                            autoComplete="off"
                            error={errors.phone?.message}
                            {...register('phone', OPTIONAL_TEXT)}
                        />
                        <TextField
                            label="WhatsApp"
                            hint="Opcional."
                            type="tel"
                            autoComplete="off"
                            error={errors.whatsapp?.message}
                            {...register('whatsapp', OPTIONAL_TEXT)}
                        />
                    </FieldRow>
                    <TextField
                        label="Correo"
                        hint="Opcional."
                        type="email"
                        autoComplete="off"
                        error={errors.email?.message}
                        {...register('email', OPTIONAL_TEXT)}
                    />
                    <TextAreaField
                        label="Horarios"
                        hint="Opcional. Uno por línea."
                        error={errors.openingHours?.message}
                        {...register('openingHours', OPTIONAL_TEXT)}
                    />
                </Stack>
            </Card>
            <SeoCard form={form} kind="branch" name="name" texts={['description']} />
        </>
    );
}
