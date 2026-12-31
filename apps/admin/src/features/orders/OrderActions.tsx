import { zodResolver } from '@hookform/resolvers/zod';
import {
    ORDER_OUTCOME_LABELS,
    ORDER_OUTCOMES,
    type OrderAdminDetail,
    orderAssignSchema,
    orderCloseSchema,
    orderNoteInsertSchema
} from '@repo/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '../../components/ui/Button.tsx';
import { SelectField, TextAreaField } from '../../components/ui/fields.tsx';
import { Actions, Row, Stack } from '../../components/ui/layout.tsx';
import { ConfirmDialog, Modal } from '../../components/ui/Modal.tsx';
import { ErrorMessage, useNotify } from '../../components/ui/messages.tsx';
import { UnsavedChanges } from '../../components/ui/UnsavedChanges.tsx';
import { describeError, type ErrorOverrides, hasErrorCode } from '../../lib/api-error.ts';
import type { orderStepsFor } from './order-permissions.ts';
import { applyOrderStep, assigneesQuery, ORDERS_KEY, orderQuery } from './orders.api.ts';

const CHANGED: ErrorOverrides = {
    conflict: 'Otra persona cambió este pedido. Ya puede ver cómo quedó.',
    forbidden: 'Solo puede hacerlo un administrador o el vendedor asignado.'
};

/** Applies a step and shows the order as it was left, also when somebody else changed it. */
function useOrderStep({ text, onDone }: { readonly text: string; readonly onDone?: () => void }) {
    const queryClient = useQueryClient();
    const notify = useNotify();
    return useMutation({
        mutationFn: applyOrderStep,
        onSuccess: (order) => {
            queryClient.setQueryData(orderQuery({ id: order.id }).queryKey, order);
            notify(text);
            onDone?.();
        },
        onError: (error) => {
            // The window decided over an order that is not like that anymore.
            if (!hasErrorCode({ error, code: 'conflict' })) return;
            notify(describeError({ error, overrides: CHANGED }));
            onDone?.();
        },
        onSettled: () => void queryClient.invalidateQueries({ queryKey: ORDERS_KEY })
    });
}

interface DialogProps {
    readonly order: OrderAdminDetail;
    readonly onClose: () => void;
}

/** Steps available for the current state of the order. */
export function OrderActions({
    order,
    steps
}: {
    readonly order: OrderAdminDetail;
    readonly steps: ReturnType<typeof orderStepsFor>;
}) {
    const [dialog, setDialog] = useState<'assign' | 'close' | 'reopen' | null>(null);
    const notify = useNotify();
    const take = useOrderStep({ text: 'El pedido quedó a su cargo.' });
    const close = () => setDialog(null);
    return (
        <Row>
            {steps.canAssign && (
                <Button variant="secondary" onClick={() => setDialog('assign')}>
                    {order.assigneeId === null ? 'Asignar' : 'Reasignar'}
                </Button>
            )}
            {steps.canTake && (
                <Button
                    isBusy={take.isPending}
                    onClick={() =>
                        take.mutate(
                            { id: order.id, step: { name: 'take' } },
                            {
                                // The button disappears and would leave the focus nowhere.
                                onSettled: () => document.getElementById('contenido')?.focus(),
                                onError: (error) => {
                                    if (hasErrorCode({ error, code: 'conflict' })) return;
                                    notify(describeError({ error, overrides: CHANGED }));
                                }
                            }
                        )
                    }
                >
                    Tomar el pedido
                </Button>
            )}
            {steps.canClose && <Button onClick={() => setDialog('close')}>Cerrar el pedido</Button>}
            {steps.canReopen && (
                <Button variant="secondary" onClick={() => setDialog('reopen')}>
                    Reabrir
                </Button>
            )}
            {dialog === 'assign' && <AssignDialog order={order} onClose={close} />}
            {dialog === 'close' && <CloseDialog order={order} onClose={close} />}
            {dialog === 'reopen' && <ReopenDialog order={order} onClose={close} />}
        </Row>
    );
}

function AssignDialog({ order, onClose }: DialogProps) {
    const assignees = useQuery(assigneesQuery);
    const assign = useOrderStep({ text: 'El pedido quedó asignado.', onDone: onClose });
    const { register, handleSubmit, formState } = useForm({
        resolver: zodResolver(orderAssignSchema),
        // The seller that the person sees now, although the order changes meanwhile.
        defaultValues: { assigneeId: '', previousAssigneeId: order.assigneeId }
    });
    return (
        <Modal title={`Asignar ${order.reference}`} isLocked={assign.isPending} onClose={onClose}>
            <form
                noValidate
                onSubmit={handleSubmit((body) =>
                    assign.mutate({ id: order.id, step: { name: 'assign', body } })
                )}
            >
                <Stack>
                    <SelectField
                        label="Vendedor"
                        error={formState.errors.assigneeId?.message}
                        {...register('assigneeId')}
                    >
                        <option value="">
                            {assignees.isPending ? 'Cargando…' : 'Elija una persona'}
                        </option>
                        {assignees.data
                            ?.filter(({ id }) => id !== order.assigneeId)
                            .map(({ id, name }) => (
                                <option key={id} value={id}>
                                    {name}
                                </option>
                            ))}
                    </SelectField>
                    <ErrorMessage error={assignees.error} />
                    <ErrorMessage
                        error={assign.error}
                        overrides={{
                            ...CHANGED,
                            validation_failed: 'Esa persona ya no puede recibir pedidos.'
                        }}
                    />
                    <Actions>
                        <Button variant="secondary" disabled={assign.isPending} onClick={onClose}>
                            Cancelar
                        </Button>
                        <Button type="submit" isBusy={assign.isPending}>
                            Asignar
                        </Button>
                    </Actions>
                </Stack>
            </form>
        </Modal>
    );
}

/** An empty note means that there is no note. */
const closeFormSchema = orderCloseSchema.extend({
    note: z
        .string()
        .transform((text) => (text.trim() === '' ? null : text))
        .pipe(orderCloseSchema.shape.note.unwrap())
});

function CloseDialog({ order, onClose }: DialogProps) {
    const finish = useOrderStep({ text: 'El pedido quedó cerrado.', onDone: onClose });
    const { register, handleSubmit, formState } = useForm<
        z.input<typeof closeFormSchema>,
        unknown,
        z.output<typeof closeFormSchema>
    >({ resolver: zodResolver(closeFormSchema), defaultValues: { note: '' } });
    return (
        <Modal title={`Cerrar ${order.reference}`} isLocked={finish.isPending} onClose={onClose}>
            <form
                noValidate
                onSubmit={handleSubmit((body) =>
                    finish.mutate({ id: order.id, step: { name: 'close', body } })
                )}
            >
                <Stack>
                    <SelectField
                        label="Resultado"
                        error={formState.errors.outcome?.message}
                        {...register('outcome')}
                    >
                        <option value="">Elija el resultado</option>
                        {ORDER_OUTCOMES.map((outcome) => (
                            <option key={outcome} value={outcome}>
                                {ORDER_OUTCOME_LABELS[outcome]}
                            </option>
                        ))}
                    </SelectField>
                    <TextAreaField
                        label="Nota (opcional)"
                        error={formState.errors.note?.message}
                        {...register('note')}
                    />
                    <ErrorMessage error={finish.error} overrides={CHANGED} />
                    <Actions>
                        <Button variant="secondary" disabled={finish.isPending} onClick={onClose}>
                            Cancelar
                        </Button>
                        <Button type="submit" isBusy={finish.isPending}>
                            Cerrar el pedido
                        </Button>
                    </Actions>
                </Stack>
            </form>
        </Modal>
    );
}

function ReopenDialog({ order, onClose }: DialogProps) {
    const reopen = useOrderStep({ text: 'El pedido volvió a seguimiento.', onDone: onClose });
    return (
        <ConfirmDialog
            title={`¿Reabrir ${order.reference}?`}
            description="Vuelve a seguimiento con el mismo vendedor. El resultado anterior queda en el historial."
            confirmLabel="Reabrir"
            isBusy={reopen.isPending}
            error={reopen.error}
            errorOverrides={CHANGED}
            onConfirm={() => reopen.mutate({ id: order.id, step: { name: 'reopen' } })}
            onClose={onClose}
        />
    );
}

/** Adds a note to the history. */
export function NoteForm({ orderId }: { readonly orderId: string }) {
    const { register, handleSubmit, formState, reset } = useForm({
        resolver: zodResolver(orderNoteInsertSchema),
        defaultValues: { note: '' }
    });
    const add = useOrderStep({ text: 'La nota quedó en el historial.', onDone: reset });
    return (
        <form
            noValidate
            onSubmit={handleSubmit((body) =>
                add.mutate({ id: orderId, step: { name: 'notes', body } })
            )}
        >
            <Stack>
                <TextAreaField
                    label="Agregar una nota"
                    hint="La ven todos los vendedores. No se puede editar ni borrar."
                    readOnly={add.isPending}
                    error={formState.errors.note?.message}
                    {...register('note')}
                />
                <UnsavedChanges isDirty={formState.isDirty} />
                <ErrorMessage error={add.error} />
                <Actions>
                    <Button type="submit" variant="secondary" isBusy={add.isPending}>
                        Agregar la nota
                    </Button>
                </Actions>
            </Stack>
        </form>
    );
}
