import type { PartnerPublicResponse } from '@repo/schemas';

/** With fewer logos they stay still: moving, each one would be seen several times at once. */
const MIN_MOVING = 16;
/** Logos that fill a screen of 3840 pixels. A shorter strip would show a gap at its end. */
const MIN_STRIP = 24;

/**
 * Divides the logos in two strips, or leaves them in a still one. `copies` says how many times a
 * strip is repeated so that it can follow itself without gaps.
 */
export function partnerStrips({
    partners
}: {
    readonly partners: readonly PartnerPublicResponse[];
}): {
    readonly isMoving: boolean;
    readonly strips: readonly (readonly PartnerPublicResponse[])[];
    readonly copies: number;
} {
    if (partners.length < MIN_MOVING) return { isMoving: false, strips: [partners], copies: 1 };
    const half = Math.ceil(partners.length / 2);
    const strips = [partners.slice(0, half), partners.slice(half)];
    const shortest = Math.floor(partners.length / 2);
    return { isMoving: true, strips, copies: Math.ceil(MIN_STRIP / shortest) + 1 };
}
