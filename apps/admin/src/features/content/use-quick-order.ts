import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useNotify } from '../../components/ui/messages.tsx';
import { describeError } from '../../lib/api-error.ts';
import { applyOrder } from '../../lib/order.ts';

/**
 * Order that is saved with every move. The next move starts from the one shown here and not
 * from the saved one, so quick moves are not lost.
 */
export function useQuickOrder<TRow extends { readonly id: string }, TSaved>({
    rows,
    scope,
    conflict,
    save,
    onSaved,
    onFailed
}: {
    readonly rows: readonly TRow[];
    /** Name of the list. Its moves are saved one after another. */
    readonly scope: string;
    /** Text shown when the list changed meanwhile. */
    readonly conflict: string;
    readonly save: (ids: readonly string[]) => Promise<TSaved>;
    readonly onSaved: (saved: TSaved) => void;
    readonly onFailed: () => void;
}): { readonly sorted: readonly TRow[]; readonly sort: (ids: readonly string[]) => void } {
    const notify = useNotify();
    const [draft, setDraft] = useState<readonly string[]>([]);
    const saving = useRef(0);
    // biome-ignore lint/correctness/useExhaustiveDependencies: it runs when the saved rows change
    useEffect(() => {
        if (saving.current === 0) setDraft((current) => (current.length === 0 ? current : []));
    }, [rows]);
    const { mutate } = useMutation({
        // Each move has the whole order, so the last one stays.
        scope: { id: scope },
        mutationFn: save,
        onSuccess: onSaved,
        onSettled: () => {
            saving.current -= 1;
        },
        onError: (error) => {
            // A later move is still being saved, and it has the whole order.
            if (saving.current > 1) return;
            setDraft([]);
            notify(describeError({ error, overrides: { conflict } }));
            onFailed();
        }
    });
    return {
        sorted: applyOrder({ rows, ids: draft }),
        sort: (ids) => {
            setDraft(ids);
            saving.current += 1;
            mutate(ids);
        }
    };
}
