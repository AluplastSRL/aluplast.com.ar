import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiRequestError } from '../../lib/api-error.ts';
import { isSame } from '../../lib/is-same.ts';

/** List that is changed here and saved as a whole. */
export interface ListDraft<TItem> {
    readonly items: readonly TItem[];
    /** Receives the current list, so changes that finish later do not lose others. */
    readonly change: (update: (items: readonly TItem[]) => readonly TItem[]) => void;
    readonly isDirty: boolean;
    readonly isSaving: boolean;
    readonly error: unknown;
    readonly save: () => void;
    readonly discard: () => void;
}

/**
 * Keeps the changes of a list until they are saved. Saving replaces the whole list, so it
 * first checks that nobody else changed it since the person started.
 */
export function useListDraft<TOwner, TItem>({
    owner,
    isReadOnly,
    read,
    prune = ({ items }) => items,
    fetchLatest,
    replace,
    onSaved
}: {
    /** What the list belongs to, as it is saved now. */
    readonly owner: TOwner;
    readonly isReadOnly: boolean;
    readonly read: (owner: TOwner) => readonly TItem[];
    /** Takes out what cannot exist in this version of the owner. */
    readonly prune?: (input: {
        readonly items: readonly TItem[];
        readonly owner: TOwner;
    }) => readonly TItem[];
    readonly fetchLatest: () => Promise<TOwner>;
    readonly replace: (items: readonly TItem[]) => Promise<TOwner>;
    readonly onSaved: (owner: TOwner) => void;
}): ListDraft<TItem> {
    const saved = read(owner);
    // `null` until something changes, so meanwhile it follows what is saved.
    const [draft, setDraft] = useState<{
        readonly base: readonly TItem[];
        readonly items: readonly TItem[];
    } | null>(null);
    const items = draft === null ? saved : prune({ items: draft.items, owner });
    const { mutate, isPending, error, reset } = useMutation({
        mutationFn: async () => {
            const latest = await fetchLatest();
            const base = prune({ items: draft?.base ?? saved, owner: latest });
            const theirs = read(latest);
            const mine = prune({ items, owner: latest });
            // An earlier attempt was saved, but its answer never arrived.
            if (isSame(mine, theirs)) return latest;
            if (!isSame(base, theirs)) {
                // The person was told, so saving again keeps this version.
                setDraft((current) => current && { ...current, base: theirs });
                throw new ApiRequestError({ code: 'conflict', message: 'The list changed' });
            }
            return replace(mine);
        },
        onSuccess: (next) => {
            onSaved(next);
            setDraft(null);
        }
    });
    return {
        items,
        change: (update) => {
            if (error !== null) reset();
            setDraft((current) => ({
                base: current?.base ?? saved,
                items: update(current?.items ?? saved)
            }));
        },
        isDirty: !isReadOnly && draft !== null && !isSame(items, saved),
        isSaving: isPending,
        error,
        save: () => mutate(),
        discard: () => {
            reset();
            setDraft(null);
        }
    };
}
