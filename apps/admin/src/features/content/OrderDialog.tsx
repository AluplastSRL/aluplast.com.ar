import {
    type QueryKey,
    type UseQueryOptions,
    useMutation,
    useQuery,
    useQueryClient
} from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { SelectField } from '../../components/ui/fields.tsx';
import { Actions, Stack } from '../../components/ui/layout.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import {
    ErrorMessage,
    ErrorState,
    LoadingState,
    useNotify
} from '../../components/ui/messages.tsx';
import { SortableList } from '../../components/ui/SortableList.tsx';
import { Hint } from '../../components/ui/text.tsx';
import { applyOrder } from '../../lib/order.ts';

/** Rows that share one order, for example the categories inside another one. */
export interface OrderGroup {
    readonly id: string;
    readonly label: string;
    readonly items: readonly {
        readonly id: string;
        readonly label: string;
        readonly picture?: ReactNode;
    }[];
}

/** Window to choose the order in which the sites show something. */
export function OrderDialog<TRow, TKey extends QueryKey>({
    query,
    invalidates,
    toGroups,
    onSave,
    onClose
}: {
    readonly query: UseQueryOptions<TRow[], Error, TRow[], TKey>;
    /** Requests that show the previous order. */
    readonly invalidates: QueryKey;
    readonly toGroups: (rows: readonly TRow[]) => readonly OrderGroup[];
    readonly onSave: (input: { readonly ids: readonly string[] }) => Promise<void>;
    readonly onClose: () => void;
}) {
    const rows = useQuery(query);
    const queryClient = useQueryClient();
    const notify = useNotify();
    const [chosen, setChosen] = useState('');
    // Only the groups that somebody sorted.
    const [orders, setOrders] = useState<Readonly<Record<string, readonly string[]>>>({});
    const groups = toGroups(rows.data ?? []).filter(({ items }) => items.length > 1);
    const group = groups.find(({ id }) => id === chosen) ?? groups[0];
    const sorted = ({ id, items }: OrderGroup) =>
        applyOrder({ rows: items, ids: orders[id] ?? [] });
    const save = useMutation({
        mutationFn: async () => {
            for (const item of groups.filter(({ id }) => orders[id] !== undefined)) {
                await onSave({ ids: sorted(item).map(({ id }) => id) });
            }
        },
        onSuccess: () => {
            notify('Se guardó el orden.');
            onClose();
        },
        onSettled: () => void queryClient.invalidateQueries({ queryKey: invalidates })
    });
    return (
        <Modal
            title="Ordenar"
            description="Es el orden en que se muestran en los sitios."
            isLocked={save.isPending}
            keepsOpenOutside
            onClose={onClose}
        >
            {rows.isPending && <LoadingState />}
            {rows.data === undefined && rows.isError && (
                <ErrorState error={rows.error} onRetry={() => void rows.refetch()} />
            )}
            {rows.data !== undefined && group === undefined && (
                <Hint>Hacen falta al menos dos elementos para ordenar.</Hint>
            )}
            {group !== undefined && (
                <Stack>
                    {groups.length > 1 && (
                        <SelectField
                            label="Qué ordenar"
                            value={group.id}
                            onChange={({ target }) => setChosen(target.value)}
                        >
                            {groups.map(({ id, label }) => (
                                <option key={id} value={id}>
                                    {label}
                                </option>
                            ))}
                        </SelectField>
                    )}
                    <SortableList
                        key={group.id}
                        label={group.label}
                        items={sorted(group)}
                        isDisabled={save.isPending}
                        onSort={(ids) => setOrders((all) => ({ ...all, [group.id]: ids }))}
                    />
                    <ErrorMessage
                        error={save.error}
                        overrides={{ conflict: 'La lista cambió. Revísela y guarde de nuevo.' }}
                    />
                    <Actions>
                        <Button variant="secondary" disabled={save.isPending} onClick={onClose}>
                            Cancelar
                        </Button>
                        <Button
                            disabled={Object.keys(orders).length === 0}
                            isBusy={save.isPending}
                            onClick={() => save.mutate()}
                        >
                            Guardar el orden
                        </Button>
                    </Actions>
                </Stack>
            )}
        </Modal>
    );
}
