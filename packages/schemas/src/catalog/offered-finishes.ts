import type { ProductFinishesReplace } from './product-parts.schema.ts';

type OfferedFinish = ProductFinishesReplace['finishes'][number];

interface VariantFinishes {
    readonly productLineId: string | null;
    readonly finishIds: readonly string[];
}

/** Finishes that a product offers in one line. One without line is offered in all of them. */
export const offeredFinishIds = ({
    finishes,
    productLineId
}: {
    readonly finishes: readonly OfferedFinish[];
    readonly productLineId: string | null;
}): ReadonlySet<string> =>
    new Set(
        finishes
            .filter((item) => item.productLineId === null || item.productLineId === productLineId)
            .map(({ finishId }) => finishId)
    );

/**
 * Variants with a finish that is offered before a change and not after it. A finish that was
 * already missing does not count, so it never prevents an unrelated change.
 */
export const variantsLosingFinishes = <TVariant extends VariantFinishes>({
    variants,
    before,
    after
}: {
    readonly variants: readonly TVariant[];
    readonly before: readonly OfferedFinish[];
    readonly after: readonly OfferedFinish[];
}): readonly TVariant[] =>
    variants.filter(({ productLineId, finishIds }) => {
        const offered = offeredFinishIds({ finishes: before, productLineId });
        const kept = offeredFinishIds({ finishes: after, productLineId });
        return finishIds.some((id) => offered.has(id) && !kept.has(id));
    });
