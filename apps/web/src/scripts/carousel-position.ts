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

/**
 * Where a logo is seen in its row. The farthest ones are hidden, because on its turn each of them
 * crosses from one end of the row to the other.
 */
export function logoPlaceOf({
    distance,
    total
}: {
    readonly distance: number;
    readonly total: number;
}): 'active' | 'near' | 'far' | 'hidden' {
    const steps = Math.abs(distance);
    if (steps >= Math.ceil(total / 2) - 1) return 'hidden';
    return steps === 0 ? 'active' : steps === 1 ? 'near' : 'far';
}
