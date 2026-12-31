import type { ProductAdminResponse } from '@repo/schemas';
import { useQueryClient } from '@tanstack/react-query';
import { useNotify } from '../../components/ui/messages.tsx';
import { type ListDraft, useListDraft } from '../content/use-list-draft.ts';
import { type ListPart, productQuery, replacePart, useStoreProduct } from './products.api.ts';
import { useReportUnsaved } from './unsaved-parts.tsx';

/** List of a product that is changed here and saved as a whole. */
export function usePartDraft<TItem>({
    product,
    part,
    unsavedName,
    isReadOnly,
    read,
    prune = ({ items }) => items,
    saved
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
}): ListDraft<TItem> {
    const queryClient = useQueryClient();
    const store = useStoreProduct();
    const notify = useNotify();
    const { id } = product;
    const draft = useListDraft<ProductAdminResponse, TItem>({
        owner: product,
        isReadOnly,
        read,
        prune: ({ items, owner }) => prune({ items, product: owner }),
        fetchLatest: () => queryClient.fetchQuery({ ...productQuery({ id }), staleTime: 0 }),
        replace: (items) =>
            replacePart({
                id,
                part,
                body: { [part === 'attributes' ? 'values' : part]: items }
            }),
        onSaved: (next) => {
            store(next);
            notify(saved);
        }
    });
    useReportUnsaved({ part: unsavedName, isDirty: draft.isDirty });
    return draft;
}
