/** Index that follows another one in a list that starts again at its end. */
export const wrapIndex = ({ index, total }: { readonly index: number; readonly total: number }) =>
    ((index % total) + total) % total;

/** Steps from the active card to another one by the shortest way: negative ones are before it. */
export function distanceTo({
    index,
    active,
    total
}: {
    readonly index: number;
    readonly active: number;
    readonly total: number;
}): number {
    const distance = wrapIndex({ index: index - active, total });
    return distance > total / 2 ? distance - total : distance;
}

/** Where a card of the carousel is seen, from its distance to the active one. */
export const placeOf = ({ distance }: { readonly distance: number }): 'active' | 'near' | 'far' =>
    (['active', 'near'] as const)[Math.abs(distance)] ?? 'far';
