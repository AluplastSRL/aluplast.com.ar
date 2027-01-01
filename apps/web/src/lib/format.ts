import type { Measure, MeasureUnit, Money } from '@repo/schemas';

const UNITS: Readonly<Record<MeasureUnit, string>> = {
    mm: ' mm',
    cm: ' cm',
    m: ' m',
    kg: ' kg',
    deg: '°'
};
const number = new Intl.NumberFormat('es-AR');
const list = new Intl.ListFormat('es-AR', { type: 'conjunction' });

/** Value of a measure as a visitor reads it, such as `600 a 2.000 mm`. */
export function formatMeasure({ measure }: { readonly measure: Measure }): string {
    if (measure.kind === 'text') return measure.text;
    const unit = UNITS[measure.unit];
    return measure.kind === 'range'
        ? `${number.format(measure.min)} a ${number.format(measure.max)}${unit}`
        : `${list.format(measure.values.map((value) => number.format(value)))}${unit}`;
}

/** Names one after the other: `Puertas, Ventanas y Postigos`. */
export const formatList = ({ items }: { readonly items: readonly string[] }): string =>
    list.format(items);

/** Price, without cents when it has none. */
export function formatMoney({ money }: { readonly money: Money }): string {
    return new Intl.NumberFormat('es-AR', {
        style: 'currency',
        currency: money.currency,
        minimumFractionDigits: money.amount % 100 === 0 ? 0 : 2
    }).format(money.amount / 100);
}

/** `1 producto`, `14 productos`. */
export const formatCount = ({ total }: { readonly total: number }): string =>
    `${number.format(total)} ${total === 1 ? 'producto' : 'productos'}`;
