import type { CurrentUserResponse } from '@repo/schemas';
import { Controller } from 'react-hook-form';
import { TextField } from '../../components/ui/fields.tsx';
import { Card, Stack } from '../../components/ui/layout.tsx';
import { ContentEditor } from '../content/ContentEditor.tsx';
import { OPTIONAL_TEXT } from '../content/form-controls.tsx';
import { ImageField } from '../media/ImageField.tsx';
import { partnerSection } from './sections.ts';

/** Creates or edits a company. `id` is `null` for a new one. */
export function PartnerPage({
    id,
    user
}: {
    readonly id: string | null;
    readonly user: CurrentUserResponse;
}) {
    return (
        <ContentEditor id={id} section={partnerSection} user={user}>
            {({ form, isDisabled }) => (
                <Card title="Datos">
                    <Stack>
                        <TextField
                            label="Nombre"
                            hint="Opcional, pero conviene: lo leen los buscadores y quienes no ven el logo."
                            autoComplete="off"
                            error={form.formState.errors.name?.message}
                            {...form.register('name', OPTIONAL_TEXT)}
                        />
                        <Controller
                            control={form.control}
                            name="logoMediaId"
                            render={({ field, fieldState }) => (
                                <ImageField
                                    label="Logo"
                                    value={field.value === '' ? null : field.value}
                                    error={fieldState.error && 'Suba el logo de la empresa.'}
                                    isDisabled={isDisabled}
                                    onChange={(mediaId) => field.onChange(mediaId ?? '')}
                                />
                            )}
                        />
                        <TextField
                            label="Sitio web"
                            hint="Opcional. El logo lleva a esa dirección."
                            spellCheck={false}
                            error={form.formState.errors.websiteUrl?.message}
                            {...form.register('websiteUrl', OPTIONAL_TEXT)}
                        />
                    </Stack>
                </Card>
            )}
        </ContentEditor>
    );
}
