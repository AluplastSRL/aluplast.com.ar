import { type CurrentUserResponse, LINE_TIERS } from '@repo/schemas';
import { SelectField } from '../../components/ui/fields.tsx';
import { Card, Stack } from '../../components/ui/layout.tsx';
import { LINE_TIER_LABELS } from '../../lib/labels.ts';
import { ContentEditor } from '../content/ContentEditor.tsx';
import { NameFields, OPTIONAL_TEXT } from '../content/form-controls.tsx';
import { MarkdownControl } from '../content/MarkdownControl.tsx';
import { ImageControl } from '../content/section-fields.tsx';
import { SitesField } from '../content/site-controls.tsx';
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
                    <ImageControl
                        control={form.control}
                        name="coverMediaId"
                        label="Portada"
                        isDisabled={isDisabled}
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
                        <SitesField
                            control={form.control}
                            name="sites"
                            hint="Elija los sitios donde se ofrece. Al cargar un producto solo se muestran las de sus sitios."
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
                        <MarkdownControl
                            control={form.control}
                            name="description"
                            label="Descripción"
                            isDisabled={isDisabled}
                        />
                    </Stack>
                </Card>
            )}
        </ContentEditor>
    );
}
