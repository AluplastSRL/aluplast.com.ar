import {
    type RedirectAdminResponse,
    type RedirectInsert,
    redirectInsertSchema
} from '@repo/schemas';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button.tsx';
import { TextAreaField, TextField } from '../../components/ui/fields.tsx';
import { Actions, Form, Stack } from '../../components/ui/layout.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { ErrorMessage, useNotify } from '../../components/ui/messages.tsx';
import { Hint } from '../../components/ui/text.tsx';
import { formResolver } from '../../lib/form-messages.ts';
import { toSitePath, withFinalSlash } from '../../lib/site-path.ts';
import { OPTIONAL_TEXT } from '../content/form-controls.tsx';
import { SiteField } from '../content/section-fields.tsx';
import { useSaveForm } from '../content/use-save-form.ts';
import { REDIRECTS_KEY, saveRedirect } from './redirects.api.ts';

/** The new address keeps its domain, so one of another site is rejected and not cut. */
const TIDY = { fromPath: toSitePath, toPath: withFinalSlash } as const;

const resolver = formResolver({ schema: redirectInsertSchema });

/** Creates a redirect, or edits `row`. */
export function RedirectDialog({
    row,
    onClose
}: {
    readonly row: RedirectAdminResponse | null;
    readonly onClose: () => void;
}) {
    const queryClient = useQueryClient();
    const notify = useNotify();
    const { form, submit, isSaving, error } = useSaveForm<RedirectAdminResponse, RedirectInsert>({
        row,
        resolver,
        toValues: (saved) => ({
            site: saved?.site ?? 'institutional',
            fromPath: saved?.fromPath ?? '',
            toPath: saved?.toPath ?? '',
            note: saved?.note ?? null
        }),
        fields: ['site', 'fromPath', 'toPath', 'note'],
        onCreate: (values) => saveRedirect({ id: null, values }),
        onUpdate: (values) => saveRedirect({ id: row?.id ?? null, values }),
        onSaved: () => {
            void queryClient.invalidateQueries({ queryKey: REDIRECTS_KEY });
            notify('Se guardó la redirección.');
            onClose();
        }
    });
    const { register, control, setValue, getValues, formState } = form;
    const { errors, isDirty } = formState;
    const tidy = (name: 'fromPath' | 'toPath') => ({
        onBlur: () => setValue(name, TIDY[name]({ text: getValues(name) }), { shouldDirty: true })
    });
    return (
        <Modal
            title={row === null ? 'Nueva redirección' : 'Editar la redirección'}
            description="Quien entre a la dirección anterior llega a la nueva. Antes de redirigir una dirección duplicada, revise en Search Console cuál es la que aparece en Google."
            isLocked={isSaving}
            keepsOpenOutside
            hasChanges={isDirty}
            onClose={onClose}
        >
            <Form
                isDisabled={isSaving}
                onSubmit={() => {
                    // Enter sends the form without leaving the field.
                    for (const name of ['fromPath', 'toPath'] as const) tidy(name).onBlur();
                    submit();
                }}
            >
                <Stack>
                    {row?.origin === 'automatic' && (
                        <Hint>La creó el sistema. Si la edita, pasa a ser manual.</Hint>
                    )}
                    <SiteField control={control} name="site" isNew={row === null} />
                    <TextField
                        label="Dirección anterior"
                        hint="Lo que sigue al dominio, por ejemplo /puertas.html. Puede pegar la dirección completa."
                        autoComplete="off"
                        spellCheck={false}
                        error={errors.fromPath?.message}
                        {...register('fromPath', tidy('fromPath'))}
                    />
                    <TextField
                        label="Dirección nueva"
                        hint="Una página del mismo sitio, por ejemplo /catalogo/puertas/."
                        autoComplete="off"
                        spellCheck={false}
                        error={errors.toPath?.message}
                        {...register('toPath', tidy('toPath'))}
                    />
                    <TextAreaField
                        label="Nota"
                        hint="Opcional. Solo se ve en el panel, por ejemplo el motivo."
                        rows={2}
                        error={errors.note?.message}
                        {...register('note', OPTIONAL_TEXT)}
                    />
                    <ErrorMessage
                        error={error}
                        overrides={{
                            conflict: 'Ya hay una redirección desde esa dirección en este sitio.'
                        }}
                    />
                    <Actions>
                        <Button type="submit" isBusy={isSaving} disabled={row !== null && !isDirty}>
                            Guardar
                        </Button>
                    </Actions>
                </Stack>
            </Form>
        </Modal>
    );
}
