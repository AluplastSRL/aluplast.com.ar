import type {
    CategoryAdminResponse,
    FinishAdminResponse,
    LineAdminResponse,
    Measure,
    ProductAdminResponse,
    ProductAttributesReplace,
    ProductFinishesReplace,
    ProductMediaReplace,
    ProductRelationsReplace,
    ProductVariantAdminResponse,
    Site
} from '@repo/schemas';
import { MEASURE_UNIT_LABELS } from '../../lib/labels.ts';
import { formatNumber, formatNumberList } from '../../lib/number.ts';

/*
 * Parts of a product as the editor changes them. They always have the same order when it
 * means nothing, so comparing two versions tells whether something changed.
 */

export type FinishChoice = ProductFinishesReplace['finishes'][number];
export type AttributeChoice = ProductAttributesReplace['values'][number];
export type MediaChoice = Required<ProductMediaReplace['media'][number]>;
export type RelationChoice = ProductRelationsReplace['relations'][number];

const finishKey = ({ finishId, productLineId }: FinishChoice) => `${finishId}/${productLineId}`;

export const sortFinishes = (finishes: readonly FinishChoice[]): readonly FinishChoice[] =>
    finishes.toSorted((a, b) => finishKey(a).localeCompare(finishKey(b)));

export const readFinishes = ({ finishes }: ProductAdminResponse) =>
    sortFinishes(finishes.map(({ finishId, productLineId }) => ({ finishId, productLineId })));

/** Adds or takes out a color of one line, or of all of them (`null`). */
export function toggleFinish({
    finishes,
    choice,
    isOffered
}: {
    readonly finishes: readonly FinishChoice[];
    readonly choice: FinishChoice;
    readonly isOffered: boolean;
}): readonly FinishChoice[] {
    const others = finishes.filter((item) => {
        if (item.finishId !== choice.finishId) return true;
        if (item.productLineId === choice.productLineId) return false;
        // Offered in every line, it does not need to be in each one.
        return !(isOffered && choice.productLineId === null);
    });
    return sortFinishes(isOffered ? [...others, choice] : others);
}

/** Colors that can be chosen for a variant of one line. */
export const offeredFinishIds = ({
    product: { finishes },
    productLineId
}: {
    readonly product: { readonly finishes: readonly FinishChoice[] };
    readonly productLineId: string | null;
}): ReadonlySet<string> =>
    new Set(
        finishes
            .filter((item) => item.productLineId === null || item.productLineId === productLineId)
            .map(({ finishId }) => finishId)
    );

/** Variants with some color that the product does not offer in their line. */
export const variantsOutsideOffer = <
    TVariant extends {
        readonly productLineId: string | null;
        readonly finishIds: readonly string[];
    }
>({
    variants,
    finishes
}: {
    readonly variants: readonly TVariant[];
    readonly finishes: readonly FinishChoice[];
}): readonly TVariant[] =>
    variants.filter(({ productLineId, finishIds }) => {
        const offered = offeredFinishIds({ product: { finishes }, productLineId });
        return finishIds.some((id) => !offered.has(id));
    });

/** Stored rows as one value per attribute: a list of options is a single value. */
export function readAttributes({
    attributes
}: Pick<ProductAdminResponse, 'attributes'>): readonly AttributeChoice[] {
    const values = new Map<string, AttributeChoice>();
    for (const { attributeId, optionId, booleanValue, numberValue } of attributes) {
        if (optionId !== null) {
            const known = values.get(attributeId);
            const optionIds = known?.type === 'option' ? known.optionIds : [];
            values.set(attributeId, {
                type: 'option',
                attributeId,
                optionIds: [...optionIds, optionId].sort()
            });
        } else if (booleanValue !== null) {
            values.set(attributeId, { type: 'boolean', attributeId, value: booleanValue });
        } else if (numberValue !== null) {
            values.set(attributeId, { type: 'number', attributeId, value: numberValue });
        }
    }
    return sortAttributes([...values.values()]);
}

const sortAttributes = (values: readonly AttributeChoice[]) =>
    values.toSorted((a, b) => a.attributeId.localeCompare(b.attributeId));

/** Changes the value of one attribute. `null` leaves it undefined. */
export function setAttribute({
    values,
    attributeId,
    value
}: {
    readonly values: readonly AttributeChoice[];
    readonly attributeId: string;
    readonly value: AttributeChoice | null;
}): readonly AttributeChoice[] {
    const others = values.filter((item) => item.attributeId !== attributeId);
    return sortAttributes(value === null ? others : [...others, value]);
}

export const readMedia = ({ media }: ProductAdminResponse): readonly MediaChoice[] =>
    media.map(({ mediaId, role, productLineId, variantId }) => ({
        mediaId,
        role,
        productLineId,
        variantId
    }));

export const readRelations = ({ relations }: ProductAdminResponse): readonly RelationChoice[] =>
    relations.map(({ relatedProductId, kind }) => ({ relatedProductId, kind }));

/** Leaves out what belongs to a line or a variant that is not in the product any more. */
export function withExistingOwner<
    TItem extends { readonly productLineId: string | null; readonly variantId?: string | null }
>({
    items,
    product: { lines, variants }
}: {
    readonly items: readonly TItem[];
    readonly product: Pick<ProductAdminResponse, 'lines' | 'variants'>;
}): readonly TItem[] {
    return items.filter(
        ({ productLineId, variantId = null }) =>
            (productLineId === null || lines.some(({ id }) => id === productLineId)) &&
            (variantId === null || variants.some(({ id }) => id === variantId))
    );
}

/** Sorts one group of a list and leaves the rest where it was. */
export function sortGroup<TItem>({
    items,
    isInGroup,
    keyOf,
    keys
}: {
    readonly items: readonly TItem[];
    readonly isInGroup: (item: TItem) => boolean;
    readonly keyOf: (item: TItem) => string;
    readonly keys: readonly string[];
}): readonly TItem[] {
    const sorted = items
        .filter(isInGroup)
        .toSorted((a, b) => keys.indexOf(keyOf(a)) - keys.indexOf(keyOf(b)));
    return [...items.filter((item) => !isInGroup(item)), ...sorted];
}

/** Name of a line of the product, which only stores its identifier. */
export function lineName({
    lines,
    lineId
}: {
    readonly lines: readonly LineAdminResponse[] | undefined;
    readonly lineId: string;
}): string {
    if (lines === undefined) return 'Cargando…';
    return lines.find(({ id }) => id === lineId)?.name ?? 'Línea en la papelera';
}

/** Name of a color or a fabric of the product. */
export function finishName({
    finishes,
    finishId
}: {
    readonly finishes: readonly FinishAdminResponse[] | undefined;
    readonly finishId: string;
}): string {
    if (finishes === undefined) return 'Cargando…';
    return finishes.find(({ id }) => id === finishId)?.name ?? 'Terminación en la papelera';
}

/** Text that identifies a variant. Many have no name, only their combination. */
export function variantName({
    variant,
    product,
    lines,
    finishes
}: {
    readonly variant: ProductVariantAdminResponse;
    readonly product: Pick<ProductAdminResponse, 'lines'>;
    readonly lines: readonly LineAdminResponse[] | undefined;
    readonly finishes: readonly FinishAdminResponse[] | undefined;
}): string {
    if (variant.name !== null) return variant.name;
    const line = product.lines.find(({ id }) => id === variant.productLineId);
    const parts = [
        ...(line === undefined ? [] : [lineName({ lines, lineId: line.lineId })]),
        ...variant.finishIds.map((finishId) => finishName({ finishes, finishId }))
    ];
    return parts.length === 0 ? 'Variante sin nombre' : parts.join(', ');
}

/** Categories of a site with the one that contains them, for a selector. */
export function categoryOptions({
    categories,
    site
}: {
    readonly categories: readonly CategoryAdminResponse[];
    readonly site: Site;
}): readonly { readonly id: string; readonly label: string }[] {
    return categories
        .filter((category) => category.site === site)
        .map(({ id, name, parentId }) => {
            const parent = categories.find((category) => category.id === parentId);
            return { id, label: parent === undefined ? name : `${parent.name} › ${name}` };
        });
}

/** Measure in one line, for example `Ancho: 600 a 2000 mm`. */
export function describeMeasure(measure: Measure): string {
    if (measure.kind === 'text') return `${measure.label}: ${measure.text}`;
    const unit = MEASURE_UNIT_LABELS[measure.unit];
    if (measure.kind === 'set') {
        return `${measure.label}: ${formatNumberList({ values: measure.values })} ${unit}`;
    }
    const [min, max] = [measure.min, measure.max].map((value) => formatNumber({ value }));
    return `${measure.label}: ${min} a ${max} ${unit}`;
}
