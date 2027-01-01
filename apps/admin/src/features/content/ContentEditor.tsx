import type { CurrentUserResponse } from '@repo/schemas';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';
import { Button } from '../../components/ui/Button.tsx';
import { Card, Form, SplitLayout, Stack } from '../../components/ui/layout.tsx';
import { ErrorMessage, useNotify } from '../../components/ui/messages.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { Hint } from '../../components/ui/text.tsx';
import { UnsavedChanges } from '../../components/ui/UnsavedChanges.tsx';
import { BackLink, ContentHeader, ContentLoader } from './ContentHeader.tsx';
import type { ContentRow } from './content.api.ts';
import type { ContentSection } from './content-section.ts';
import { useSaveForm } from './use-save-form.ts';

/** What the fields of a section receive. */
export interface ContentFields<TRow extends ContentRow, TValues extends FieldValues> {
    readonly form: UseFormReturn<TValues>;
    readonly row: TRow | null;
    readonly isDisabled: boolean;
}

interface EditorProps<TRow extends ContentRow, TValues extends FieldValues> {
    readonly section: ContentSection<TRow, TValues>;
    readonly user: CurrentUserResponse;
    /** Main fields of the form. */
    readonly children: (fields: ContentFields<TRow, TValues>) => ReactNode;
    /** Fields of the side column, such as the photo. */
    readonly side?: (fields: ContentFields<TRow, TValues>) => ReactNode;
    /** Data that is saved apart from the form. */
    readonly below?: (input: {
        readonly row: TRow;
        readonly isReadOnly: boolean;
        /** Tells whether that part has something to save, which stops the actions. */
        readonly onDirty: (isDirty: boolean) => void;
    }) => ReactNode;
    /** Why something published is not visible yet, if it depends on another thing. */
    readonly hiddenReason?: (row: TRow) => string | null;
}

/** Page to create or edit one kind of content, with its state and its actions. */
export function ContentEditor<TRow extends ContentRow, TValues extends FieldValues>({
    id,
    ...props
}: EditorProps<TRow, TValues> & {
    /** `null` for a new one. */
    readonly id: string | null;
}) {
    if (id === null) return <EditorForm {...props} row={null} />;
    return (
        <ContentLoader id={id} section={props.section}>
            {(row) => <EditorForm {...props} row={row} />}
        </ContentLoader>
    );
}

const describe = (row: ContentRow | null): string => {
    if (row === null) return 'Se guarda como borrador. No se ve en los sitios hasta publicarlo.';
    if (row.deletedAt !== null) return 'No se puede modificar mientras esté en la papelera.';
    return row.status === 'published'
        ? 'Los cambios se ven en los sitios apenas se guardan.'
        : 'No se ve en los sitios.';
};

function EditorForm<TRow extends ContentRow, TValues extends FieldValues>({
    section,
    user,
    row,
    children,
    side,
    below,
    hiddenReason
}: EditorProps<TRow, TValues> & { readonly row: TRow | null }) {
    const { api, path, texts, permissions, resolver, toValues, fields } = section;
    const toBody = (values: Partial<TValues>) => section.toBody?.({ values, row }) ?? values;
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const notify = useNotify();
    const { form, submit, isSaving, error } = useSaveForm<TRow, TValues>({
        row,
        resolver,
        toValues,
        fields,
        onCreate: (values) => api.create({ values: toBody(values) }),
        onUpdate: (values) => api.update({ id: row?.id ?? '', values: toBody(values) }),
        onSaved: (saved) => {
            queryClient.setQueryData(api.detailQuery({ id: saved.id }).queryKey, saved);
            void queryClient.invalidateQueries({ queryKey: api.key });
            notify(`Se guardó ${texts.one} «${saved.name}».`);
            if (row === null) {
                void navigate({
                    to: `${path}$id/`,
                    params: { id: saved.id },
                    replace: true,
                    ignoreBlocker: true
                });
            }
        }
    });
    const canWrite = user.permissions.includes(permissions.write);
    const isReadOnly = !canWrite || (row !== null && row.deletedAt !== null);
    const { isDirty } = form.formState;
    const [isBelowDirty, setIsBelowDirty] = useState(false);
    const hasChanges = !isReadOnly && (isDirty || isBelowDirty);
    const reason = row?.status === 'published' ? hiddenReason?.(row) : null;
    const input = { form, row, isDisabled: isReadOnly || isSaving };
    return (
        <>
            {row === null ? (
                <PageHeader
                    title={texts.create}
                    back={<BackLink path={path} title={texts.title} />}
                />
            ) : (
                <ContentHeader
                    section={section}
                    user={user}
                    row={row}
                    isBlocked={isSaving || hasChanges}
                />
            )}
            <Stack>
                <Form isDisabled={input.isDisabled} onSubmit={submit}>
                    <SplitLayout
                        aside={
                            <>
                                <Card title={isReadOnly ? 'Sobre esta página' : 'Guardar'}>
                                    <Stack>
                                        <Hint>{reason ?? describe(row)}</Hint>
                                        {row === null && texts.later !== undefined && (
                                            <Hint>{texts.later}</Hint>
                                        )}
                                        <ErrorMessage
                                            error={error}
                                            overrides={{ conflict: texts.conflict }}
                                        />
                                        {!isReadOnly && (
                                            <Button
                                                type="submit"
                                                isBusy={isSaving}
                                                disabled={row !== null && !isDirty}
                                            >
                                                {row?.status === 'published'
                                                    ? 'Guardar y publicar cambios'
                                                    : 'Guardar'}
                                            </Button>
                                        )}
                                        {row !== null && hasChanges && (
                                            <Hint>
                                                Guarde los cambios para poder publicar, archivar o
                                                eliminar.
                                            </Hint>
                                        )}
                                    </Stack>
                                </Card>
                                {side?.(input)}
                            </>
                        }
                    >
                        {children(input)}
                    </SplitLayout>
                    <UnsavedChanges isDirty={isDirty && !isReadOnly} />
                </Form>
                {row !== null && below?.({ row, isReadOnly, onDirty: setIsBelowDirty })}
            </Stack>
        </>
    );
}
