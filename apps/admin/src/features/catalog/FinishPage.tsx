import { type CurrentUserResponse, FINISH_KIND_LABELS, FINISH_KINDS } from '@repo/schemas';
import { Controller } from 'react-hook-form';
import { ColorField, SelectField, TextField } from '../../components/ui/fields.tsx';
import { Card, Stack } from '../../components/ui/layout.tsx';
import { TextListField } from '../../components/ui/TextListField.tsx';
import { ContentEditor } from '../content/ContentEditor.tsx';
import { NameFields, OPTIONAL_TEXT } from '../content/form-controls.tsx';
import { SitesField } from '../content/site-controls.tsx';
import { ImageField } from '../media/ImageField.tsx';
import { finishSection } from './sections.ts';

const MAX_DETAILS = 20;

/** Creates or edits a color or a fabric. `id` is `null` for a new one. */
export function FinishPage({
    id,
    user
}: {
    readonly id: string | null;
    readonly user: CurrentUserResponse;
}) {
    return (
        <ContentEditor
            id={id}
            section={finishSection}
            user={user}
            side={({ form, isDisabled }) => (
                <Card title="Muestra">
                    <Stack>
                        <Controller
                            control={form.control}
                            name="swatchMediaId"
                            render={({ field, fieldState }) => (
                                <ImageField
                                    label="Foto"
                                    value={field.value ?? null}
                                    error={fieldState.error?.message}
                                    isDisabled={isDisabled}
                                    onChange={field.onChange}
                                />
                            )}
                        />
                        <Controller
                            control={form.control}
                            name="colorHex"
                            render={({ field, fieldState }) => (
                                <ColorField
                                    label="Color aproximado"
                                    hint="Opcional. Cárguelo solo si el fabricante lo informa."
                                    value={field.value ?? null}
                                    error={fieldState.error?.message}
                                    onChange={field.onChange}
                                />
                            )}
                        />
                    </Stack>
                </Card>
            )}
        >
            {({ form, row }) => (
                <Card title="Datos">
                    <Stack>
                        <NameFields
                            form={form}
                            name="name"
                            slug="slug"
                            isNew={row === null}
                            slugLabel="Dirección"
                            slugHint="Identifica el color en la dirección al filtrar productos. Si la cambia, los enlaces compartidos con ese filtro dejan de funcionar."
                        />
                        <Controller
                            control={form.control}
                            name="kind"
                            render={({ field, fieldState }) => (
                                <SelectField
                                    label="Tipo"
                                    hint={
                                        row === null
                                            ? 'No se puede cambiar después.'
                                            : 'No se puede cambiar.'
                                    }
                                    disabled={row !== null}
                                    error={fieldState.error?.message}
                                    ref={field.ref}
                                    value={field.value}
                                    onChange={field.onChange}
                                >
                                    {FINISH_KINDS.map((kind) => (
                                        <option key={kind} value={kind}>
                                            {FINISH_KIND_LABELS[kind]}
                                        </option>
                                    ))}
                                </SelectField>
                            )}
                        />
                        <SitesField
                            control={form.control}
                            name="sites"
                            hint="Elija los sitios donde se ofrece. Al cargar un producto solo se muestran los de sus sitios."
                        />
                        <TextField
                            label="Serie"
                            hint="Opcional. Como la publica el fabricante, por ejemplo Serie T."
                            error={form.formState.errors.series?.message}
                            {...form.register('series', OPTIONAL_TEXT)}
                        />
                        <Controller
                            control={form.control}
                            name="details"
                            render={({ field }) => (
                                <TextListField
                                    label="Detalles"
                                    hint="Opcional. Composición, cuidados u otros datos."
                                    itemLabel="Detalle"
                                    addLabel="Agregar un detalle"
                                    max={MAX_DETAILS}
                                    values={field.value ?? []}
                                    errors={(field.value ?? []).map(
                                        (_, index) =>
                                            form.formState.errors.details?.[index]?.message
                                    )}
                                    onChange={field.onChange}
                                />
                            )}
                        />
                    </Stack>
                </Card>
            )}
        </ContentEditor>
    );
}
