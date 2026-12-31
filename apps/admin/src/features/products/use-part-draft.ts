import type { ProductAdminResponse } from '@repo/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNotify } from '../../components/ui/messages.tsx';
import { ApiRequestError } from '../../lib/api-error.ts';
import { type ListPart, productQuery, replacePart, useStoreProduct } from './products.api.ts';
import { useReportUnsaved } from './unsaved-parts.tsx';

/** List of a product that is changed here and saved as a whole. */
export interface PartDraft<TItem> {
    readonly items: readonly TItem[];
    /** Receives the current list, so changes that finish later do not lose others. */
    readonly change: (update: (items: readonly TItem[]) => readonly TItem[]) => void;
    readonly isDirty: boolean;
    readonly isSaving: boolean;
    readonly error: unknown;
    readonly save: () => void;
    readonly discard: () => void;
}

const isSame = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * Keeps the changes of a list until they are saved. Saving replaces the whole list, so it
 * first checks that nobody else changed it since the person started.
 */
export function usePartDraft<TItem>({
    product,
    part,
    unsavedName,
    isReadOnly,
    read,
    prune = ({ items }) => items,
    saved: savedText
}: {
    readonly product: ProductAdminResponse;
    readonly part: ListPart;
    /** Name for the page, which knows what is not saved. */
    readonly unsavedName: string;
    readonly isReadOnly: boolean;
    readonly read: (product: ProductAdminResponse) => readonly TItem[];
    /** Takes out what cannot exist in this version of the product. */
    readonly prune?: (input: {
        readonly items: readonly TItem[];
        readonly product: ProductAdminResponse;
    }) => readonly TItem[];
    readonly saved: string;
}): PartDraft<TItem> {
    const queryClient = useQueryClient();
    const store = useStoreProduct();
    const notify = useNotify();
    const { id } = product;
    const saved = read(product);
    // `null` until something changes, so meanwhile it follows what is saved.
    const [draft, setDraft] = useState<{
        readonly base: readonly TItem[];
        readonly items: readonly TItem[];
    } | null>(null);
    const items = draft === null ? saved : prune({ items: draft.items, product });
    const isDirty = !isReadOnly && draft !== null && !isSame(items, saved);
    useReportUnsaved({ part: unsavedName, isDirty });
    const { mutate, isPending, error, reset } = useMutation({
        mutationFn: async () => {
            const latest = await queryClient.fetchQuery({ ...productQuery({ id }), staleTime: 0 });
            const base = prune({ items: draft?.base ?? saved, product: latest });
            const theirs = read(latest);
            if (!isSame(base, theirs)) {
                // The person was told, so saving again keeps this version.
                setDraft((current) => current && { ...current, base: theirs });
                throw new ApiRequestError({ code: 'conflict', message: 'The list changed' });
            }
            return replacePart({
                id,
                part,
                body: {
                    [part === 'attributes' ? 'values' : part]: prune({ items, product: latest })
                }
            });
        },
        onSuccess: (next) => {
            store(next);
            setDraft(null);
            notify(savedText);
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
        isDirty,
        isSaving: isPending,
        error,
        save: () => mutate(),
        discard: () => {
            reset();
            setDraft(null);
        }
    };
}
