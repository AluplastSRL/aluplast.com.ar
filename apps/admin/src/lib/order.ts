/** Copy of a list with one item in another place. */
export function moveItem<TItem>({
    items,
    from,
    to
}: {
    readonly items: readonly TItem[];
    readonly from: number;
    readonly to: number;
}): readonly TItem[] {
    const item = items[from];
    if (item === undefined) return items;
    const others = items.filter((_, index) => index !== from);
    return [...others.slice(0, to), item, ...others.slice(to)];
}

/**
 * Sorts the rows as somebody chose. Rows that appeared meanwhile go at the end and the ones
 * that are gone are left out.
 */
export function applyOrder<TRow extends { readonly id: string }>({
    rows,
    ids
}: {
    readonly rows: readonly TRow[];
    readonly ids: readonly string[];
}): readonly TRow[] {
    const chosen = ids.flatMap((id) => rows.find((row) => row.id === id) ?? []);
    return [...chosen, ...rows.filter(({ id }) => !ids.includes(id))];
}
