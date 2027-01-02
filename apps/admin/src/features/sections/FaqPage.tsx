import type { CurrentUserResponse } from '@repo/schemas';
import { TextField } from '../../components/ui/fields.tsx';
import { Card, Stack } from '../../components/ui/layout.tsx';
import { ContentEditor } from '../content/ContentEditor.tsx';
import { OPTIONAL_TEXT } from '../content/form-controls.tsx';
import { MarkdownControl } from '../content/MarkdownControl.tsx';
import { SiteField } from '../content/section-fields.tsx';
import { faqSection } from './sections.ts';

/** Creates or edits a question. `id` is `null` for a new one. */
export function FaqPage({
    id,
    user
}: {
    readonly id: string | null;
    readonly user: CurrentUserResponse;
}) {
    return (
        <ContentEditor id={id} section={faqSection} user={user}>
            {({ form, row, isDisabled }) => (
                <Card title="Datos">
                    <Stack>
                        <TextField
                            label="Pregunta"
                            autoComplete="off"
                            error={form.formState.errors.question?.message}
                            {...form.register('question')}
                        />
                        <MarkdownControl
                            control={form.control}
                            name="answer"
                            label="Respuesta"
                            isDisabled={isDisabled}
                        />
                        <SiteField control={form.control} name="site" isNew={row === null} />
                        <TextField
                            label="Tema"
                            hint="Opcional. Con el nombre de una categoría, la pregunta aparece en esa categoría. Sin tema, en el inicio."
                            autoComplete="off"
                            error={form.formState.errors.topic?.message}
                            {...form.register('topic', OPTIONAL_TEXT)}
                        />
                    </Stack>
                </Card>
            )}
        </ContentEditor>
    );
}
