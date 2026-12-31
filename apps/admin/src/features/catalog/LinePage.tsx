import { type CurrentUserResponse, LINE_TIERS } from '@repo/schemas';
import { Controller } from 'react-hook-form';
import { SelectField } from '../../components/ui/fields.tsx';
import { Card, Stack } from '../../components/ui/layout.tsx';
import { MarkdownField } from '../../components/ui/MarkdownField.tsx';
import { LINE_TIER_LABELS } from '../../lib/labels.ts';
import { ContentEditor } from '../content/ContentEditor.tsx';
import { ImageField } from '../media/ImageField.tsx';
import { NameFields, OPTIONAL_TEXT } from './form-controls.tsx';
import { lineSection } from './sections.ts';

/** Creates or edits a line. `id` is `null` for a new one. */
export function LinePage({
    id,
    user
}: {
    readonly id: string | null;
    readonly user: CurrentUserResponse;
}) {
    return (
        <ContentEditor
            id={id}
            section={lineSection}
            user={user}
            side={({ form, isDisabled }) => (
                <Card title="Foto">
                    <Controller
                        control={form.control}
                        name="coverMediaId"
                        render={({ field, fieldState }) => (
                            <ImageField
                                label="Portada"
                                value={field.value ?? null}
                                error={fieldState.error?.message}
                                isDisabled={isDisabled}
                                onChange={field.onChange}
                            />
                        )}
                    />
                </Card>
            )}
        >
            {({ form, row, isDisabled }) => (
                <Card title="Datos">
                    <Stack>
                        <NameFields
                            form={form}
                            name="name"
                            slug="slug"
                            isNew={row === null}
                            slugLabel="Dirección"
                            slugHint="Identifica la línea en la dirección al filtrar productos. Si la cambia, los enlaces compartidos con ese filtro dejan de funcionar."
                        />
                        <SelectField
                            label="Prestación"
                            hint="Opcional. Nivel de la línea frente a las demás."
                            error={form.formState.errors.tier?.message}
                            {...form.register('tier', OPTIONAL_TEXT)}
                        >
                            <option value="">Sin definir</option>
                            {LINE_TIERS.map((tier) => (
                                <option key={tier} value={tier}>
                                    {LINE_TIER_LABELS[tier]}
                                </option>
                            ))}
                        </SelectField>
                        <Controller
                            control={form.control}
                            name="description"
                            render={({ field, fieldState }) => (
                                <MarkdownField
                                    label="Descripción"
                                    value={field.value ?? null}
                                    error={fieldState.error?.message}
                                    isDisabled={isDisabled}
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
