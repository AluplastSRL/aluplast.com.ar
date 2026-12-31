import type { ProductAdminResponse } from '@repo/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Trash2 } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { Button, IconButton } from '../../components/ui/Button.tsx';
import { Card, Stack } from '../../components/ui/layout.tsx';
import { ConfirmDialog } from '../../components/ui/Modal.tsx';
import { useNotify } from '../../components/ui/messages.tsx';
import { SortableList } from '../../components/ui/SortableList.tsx';
import { Hint } from '../../components/ui/text.tsx';
import { useQuickOrder } from '../content/use-quick-order.ts';
import {
    productQuery,
    removePart,
    reorderPart,
    type SortablePart,
    useStoreProduct
} from './products.api.ts';

interface PartRow {
    readonly id: string;
    readonly label: string;
    readonly detail?: ReactNode;
}

/** Lines, models or variants of a product. Every change is saved at once. */
export function PartsCard({
    product: { id },
    part,
    rows,
    isReadOnly,
    texts,
    canAdd = true,
    renderForm
}: {
    readonly product: ProductAdminResponse;
    readonly part: SortablePart;
    readonly rows: readonly PartRow[];
    readonly isReadOnly: boolean;
    readonly texts: {
        readonly title: string;
        readonly hint: string;
        readonly empty: string;
        readonly add: string;
        /** One of them with its article: `el modelo`. */
        readonly one: string;
        readonly removing: string;
        readonly removeConflict?: string;
    };
    readonly canAdd?: boolean;
    /** Window to add (`null`) or edit one. */
    readonly renderForm: (input: {
        readonly partId: string | null;
        readonly onClose: () => void;
    }) => ReactNode;
}) {
    const queryClient = useQueryClient();
    const store = useStoreProduct();
    const [open, setOpen] = useState<{
        readonly kind: 'form' | 'remove';
        readonly row: PartRow | null;
    } | null>(null);
    const close = () => setOpen(null);
    const notify = useNotify();
    // Without this, the window would go from editing it to adding an incomplete one.
    const isGone =
        open?.kind === 'form' && open.row !== null && !rows.some(({ id }) => id === open.row?.id);
    useEffect(() => {
        if (!isGone) return;
        setOpen(null);
        notify('Otra persona lo quitó mientras lo editaba. No se guardó.');
    }, [isGone, notify]);
    const { sorted, sort } = useQuickOrder({
        rows,
        scope: `${part}-${id}`,
        conflict: 'La lista cambió. Revísela y ordénela de nuevo.',
        save: (ids) => reorderPart({ id, part, ids }),
        onSaved: store,
        onFailed: () =>
            void queryClient.invalidateQueries({ queryKey: productQuery({ id }).queryKey })
    });
    const remove = useMutation({
        mutationFn: ({ partId }: { readonly partId: string }) => removePart({ id, part, partId }),
        onSuccess: (saved) => {
            store(saved);
            close();
        }
    });
    return (
        <Card
            title={texts.title}
            action={
                !isReadOnly && (
                    <Button
                        variant="secondary"
                        disabled={!canAdd}
                        onClick={() => setOpen({ kind: 'form', row: null })}
                    >
                        {texts.add}
                    </Button>
                )
            }
        >
            <Stack>
                <Hint>{texts.hint}</Hint>
                {sorted.length === 0 ? (
                    <Hint>{texts.empty}</Hint>
                ) : (
                    <SortableList
                        label={texts.title}
                        isDisabled={isReadOnly}
                        onSort={sort}
                        items={sorted.map((row) => ({
                            ...row,
                            actions: isReadOnly ? undefined : (
                                <>
                                    <IconButton
                                        label={`Editar ${row.label}`}
                                        icon={Pencil}
                                        onClick={() => setOpen({ kind: 'form', row })}
                                    />
                                    <IconButton
                                        label={`Quitar ${row.label}`}
                                        icon={Trash2}
                                        onClick={() => {
                                            remove.reset();
                                            setOpen({ kind: 'remove', row });
                                        }}
                                    />
                                </>
                            )
                        }))}
                    />
                )}
            </Stack>
            {open?.kind === 'form' &&
                !isGone &&
                renderForm({ partId: open.row?.id ?? null, onClose: close })}
            {open?.kind === 'remove' && open.row !== null && (
                <ConfirmDialog
                    title={`¿Quitar ${texts.one} «${open.row.label}»?`}
                    description={texts.removing}
                    confirmLabel="Quitar"
                    isDangerous
                    isBusy={remove.isPending}
                    error={remove.error}
                    errorOverrides={
                        texts.removeConflict === undefined
                            ? undefined
                            : { conflict: texts.removeConflict }
                    }
                    onConfirm={() => {
                        if (open.row !== null) remove.mutate({ partId: open.row.id });
                    }}
                    onClose={close}
                />
            )}
        </Card>
    );
}
