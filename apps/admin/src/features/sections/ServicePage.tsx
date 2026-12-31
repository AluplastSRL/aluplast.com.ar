import { buildPagePath, type CurrentUserResponse } from '@repo/schemas';
import { TextAreaField } from '../../components/ui/fields.tsx';
import { Card, Stack } from '../../components/ui/layout.tsx';
import { ContentEditor } from '../content/ContentEditor.tsx';
import { NameFields, OPTIONAL_TEXT } from '../content/form-controls.tsx';
import { MarkdownControl } from '../content/MarkdownControl.tsx';
import { SeoCard } from '../content/SeoCard.tsx';
import { ImageControl, SiteField } from '../content/section-fields.tsx';
import { pageAddressHint } from './page-texts.ts';
import { serviceSection } from './sections.ts';

/** Creates or edits a service. `id` is `null` for a new one. */
export function ServicePage({
    id,
    user
}: {
    readonly id: string | null;
    readonly user: CurrentUserResponse;
}) {
    return (
        <ContentEditor
            id={id}
            section={serviceSection}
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
                <>
                    <Card title="Datos">
                        <Stack>
                            <NameFields
                                form={form}
                                name="name"
                                slug="slug"
                                isNew={row === null}
                                slugLabel="Dirección"
                                slugHint={pageAddressHint({
                                    path: buildPagePath({ kind: 'service', slug: 'nombre' })
                                })}
                            />
                            <SiteField control={form.control} name="site" isNew={row === null} />
                            <TextAreaField
                                label="Resumen"
                                hint="Opcional. Se ve en el listado de servicios."
                                error={form.formState.errors.summary?.message}
                                {...form.register('summary', OPTIONAL_TEXT)}
                            />
                            <MarkdownControl
                                control={form.control}
                                name="description"
                                label="Descripción"
                                isDisabled={isDisabled}
                            />
                        </Stack>
                    </Card>
                    <SeoCard
                        form={form}
                        kind="service"
                        name="name"
                        texts={['summary', 'description']}
                    />
                </>
            )}
        </ContentEditor>
    );
}
