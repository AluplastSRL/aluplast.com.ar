import type { PartnerPublicResponse } from '@repo/schemas';

/** With fewer logos they stay still: moving, each one would be seen several times at once. */
const MIN_MOVING = 16;
/** Logos that fill a screen of 3840 pixels. A shorter strip would show a gap at its end. */
const MIN_STRIP = 24;

/** Divides the logos in two strips that can follow themselves without gaps, or in a still one. */
export function partnerStrips({
    partners
}: {
    readonly partners: readonly PartnerPublicResponse[];
}): {
    readonly isMoving: boolean;
    readonly strips: readonly (readonly PartnerPublicResponse[])[];
} {
    if (partners.length < MIN_MOVING) return { isMoving: false, strips: [partners] };
    const half = Math.ceil(partners.length / 2);
    const strips = [partners.slice(0, half), partners.slice(half)].map((strip) =>
        Array.from({ length: Math.ceil(MIN_STRIP / strip.length) }, () => strip).flat()
    );
    return { isMoving: true, strips };
}
