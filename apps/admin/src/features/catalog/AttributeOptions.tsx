import {
    type AttributeAdminResponse,
    type AttributeOption,
    type AttributeOptionInsert,
    attributeOptionInsertSchema
} from '@repo/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, IconButton } from '../../components/ui/Button.tsx';
import { Actions, Card, Form, Stack } from '../../components/ui/layout.tsx';
import { ConfirmDialog, Modal } from '../../components/ui/Modal.tsx';
import { ErrorMessage, useNotify } from '../../components/ui/messages.tsx';
import { SortableList } from '../../components/ui/SortableList.tsx';
import { Hint } from '../../components/ui/text.tsx';
import { describeError } from '../../lib/api-error.ts';
import { formResolver } from '../../lib/form-messages.ts';
import { applyOrder } from '../../lib/order.ts';
import { useSaveForm } from '../content/use-save-form.ts';
import {
    ATTRIBUTES_KEY,
    addOption,
    attributeQuery,
    deleteOption,
    reorderOptions,
    updateOption
} from './attributes.api.ts';
import { NameFields } from './form-controls.tsx';

const resolver = formResolver({ schema: attributeOptionInsertSchema });

type Open = { readonly kind: 'form' | 'delete'; readonly option: AttributeOption | null };

/** Updates the page with the answer of the API, which is the whole attribute. */
function useStoreAttribute() {
    const queryClient = useQueryClient();
    return (saved: AttributeAdminResponse): void => {
        queryClient.setQueryData(attributeQuery({ id: saved.id }).queryKey, saved);
        void queryClient.invalidateQueries({ queryKey: ATTRIBUTES_KEY });
    };
}

/** Values that a product can take. Every change is saved at once. */
export function AttributeOptions({
    attribute,
    isReadOnly,
    canDelete
}: {
    readonly attribute: AttributeAdminResponse;
    readonly isReadOnly: boolean;
    readonly canDelete: boolean;
}) {
    const { id } = attribute;
    const queryClient = useQueryClient();
    const store = useStoreAttribute();
    const notify = useNotify();
    const [open, setOpen] = useState<Open | null>(null);
    const close = () => setOpen(null);
    // Order chosen here, shown at once: the next move starts from it and not from the saved one.
    const [draft, setDraft] = useState<readonly string[]>([]);
    const saving = useRef(0);
    // biome-ignore lint/correctness/useExhaustiveDependencies: it runs when the saved options change
    useEffect(() => {
        if (saving.current === 0) setDraft([]);
    }, [attribute.options]);
    const sort = useMutation({
        // Quick moves wait for each other. Each one has the whole order, so the last one stays.
        scope: { id: `options-${id}` },
        mutationFn: (ids: readonly string[]) => reorderOptions({ id, ids }),
        onSuccess: store,
        onSettled: () => {
            saving.current -= 1;
        },
        onError: (error) => {
            // A later move is still being saved, and it has the whole order.
            if (saving.current > 1) return;
            setDraft([]);
            const conflict = 'Las opciones cambiaron. Revíselas y ordénelas de nuevo.';
            notify(describeError({ error, overrides: { conflict } }));
            void queryClient.invalidateQueries({ queryKey: ATTRIBUTES_KEY });
        }
    });
    const remove = useMutation({
        mutationFn: ({ optionId }: { readonly optionId: string }) => deleteOption({ id, optionId }),
        onSuccess: (saved) => {
            store(saved);
            close();
        }
    });
    const options = applyOrder({ rows: attribute.options, ids: draft });
    return (
        <Card
            title="Opciones"
            action={
                !isReadOnly && (
                    <Button
                        variant="secondary"
                        onClick={() => setOpen({ kind: 'form', option: null })}
                    >
                        Agregar una opción
                    </Button>
                )
            }
        >
            {options.length === 0 ? (
                <Hint>Todavía no tiene opciones.</Hint>
            ) : (
                <SortableList
                    label="Opciones"
                    isDisabled={isReadOnly}
                    onSort={(ids) => {
                        setDraft(ids);
                        saving.current += 1;
                        sort.mutate(ids);
                    }}
                    items={options.map((option) => ({
                        id: option.id,
                        label: option.name,
                        actions: isReadOnly ? undefined : (
                            <>
                                <IconButton
                                    label={`Editar ${option.name}`}
                                    icon={Pencil}
                                    onClick={() => setOpen({ kind: 'form', option })}
                                />
                                {canDelete && (
                                    <IconButton
                                        label={`Borrar ${option.name}`}
                                        icon={Trash2}
                                        onClick={() => {
                                            remove.reset();
                                            setOpen({ kind: 'delete', option });
                                        }}
                                    />
                                )}
                            </>
                        )
                    }))}
                />
            )}
            {open?.kind === 'form' && (
                <OptionDialog
                    attributeId={id}
                    option={open.option}
                    onSaved={store}
                    onClose={close}
                />
            )}
            {open?.kind === 'delete' && open.option !== null && (
                <ConfirmDialog
                    title={`¿Borrar la opción «${open.option.name}»?`}
                    description="No se puede deshacer."
                    confirmLabel="Borrar definitivamente"
                    isDangerous
                    isBusy={remove.isPending}
                    error={remove.error}
                    errorOverrides={{ conflict: 'No se puede borrar porque un producto la usa.' }}
                    onConfirm={() => {
                        if (open.option !== null) remove.mutate({ optionId: open.option.id });
                    }}
                    onClose={close}
                />
            )}
        </Card>
    );
}

function OptionDialog({
    attributeId: id,
    option,
    onSaved,
    onClose
}: {
    readonly attributeId: string;
    readonly option: AttributeOption | null;
    readonly onSaved: (attribute: AttributeAdminResponse) => void;
    readonly onClose: () => void;
}) {
    const { form, submit, isSaving, error } = useSaveForm<
        AttributeAdminResponse | AttributeOption,
        AttributeOptionInsert
    >({
        row: option,
        resolver,
        toValues: (row) => ({
            name: row?.name ?? '',
            slug: row !== null && 'slug' in row ? row.slug : ''
        }),
        fields: ['name', 'slug'],
        onCreate: (values) => addOption({ id, values }),
        onUpdate: (values) => updateOption({ id, optionId: option?.id ?? '', values }),
        onSaved: (saved) => {
            // Without changes, the form answers the same option.
            if ('options' in saved) onSaved(saved);
            onClose();
        }
    });
    return (
        <Modal
            title={option === null ? 'Agregar una opción' : 'Editar la opción'}
            isLocked={isSaving}
            keepsOpenOutside
            onClose={onClose}
        >
            <Form isDisabled={isSaving} onSubmit={submit}>
                <Stack>
                    <NameFields
                        form={form}
                        name="name"
                        slug="slug"
                        isNew={option === null}
                        slugLabel="Nombre en la dirección"
                        slugHint="Identifica la opción en la dirección al filtrar."
                    />
                    <ErrorMessage
                        error={error}
                        overrides={{
                            conflict: 'Ya hay otra opción con ese nombre en la dirección.'
                        }}
                    />
                    <Actions>
                        <Button type="submit" isBusy={isSaving}>
                            Guardar
                        </Button>
                    </Actions>
                </Stack>
            </Form>
        </Modal>
    );
}
