import type { Measure, ProductPublicResponse } from '@repo/schemas';
import { formatMeasure } from './format.ts';

type Model = ProductPublicResponse['models'][number];

/** Limits of a measure, in millimetres. */
interface Limits {
    readonly min: number;
    readonly max: number;
}

export interface ModelRow {
    readonly id: string;
    /** Name as it is in the panel, for the order and the message. */
    readonly fullName: string;
    /** Name without its code, which goes under it. */
    readonly name: string;
    readonly code: string | null;
    /** Possible widths, if every model of the product has them. */
    readonly width: (Limits & { readonly text: string }) | null;
    readonly height: string | null;
    /** Measures that do not have a place of their own, one after the other. */
    readonly measures: readonly string[];
    readonly notes: string | null;
}

export interface ModelTable {
    readonly rows: readonly ModelRow[];
    /** Widths of all the models together, if the visitor can look for theirs. */
    readonly widths: Limits | null;
    /** The same heights as the visitor reads them, if every model says its own. */
    readonly heights: string | null;
}

const MILLIMETRES: Readonly<Record<string, number>> = { mm: 1, cm: 10, m: 1000 };
const LABELS = 'ancho|base|altura|alto';

const isHeight = ({ label }: Measure): boolean => /^alt(o|ura)$/i.test(label);

/** The page speaks in centimetres, as the fields where the visitor writes. */
function inCentimetres(measure: Measure): Measure {
    if (measure.kind === 'text') return measure;
    const factor = MILLIMETRES[measure.unit];
    if (factor === undefined) return measure;
    const convert = (value: number): number => (value * factor) / 10;
    return measure.kind === 'range'
        ? { ...measure, min: convert(measure.min), max: convert(measure.max), unit: 'cm' }
        : { ...measure, values: measure.values.map(convert), unit: 'cm' };
}

/** Widths between which a model is made, in a product where they are published as a range. */
function readWidth({ measures }: Model): Limits | null {
    const width = measures.find(({ label }) => /^ancho$/i.test(label));
    if (width?.kind !== 'range') return null;
    const factor = MILLIMETRES[width.unit];
    return factor === undefined ? null : { min: width.min * factor, max: width.max * factor };
}

/** Name without the code that is shown apart, such as `5000-C: Puerta + Paño Fijo`. */
function shortName({ name, code }: Model): string {
    if (code === null || !name.includes(code)) return name;
    const rest = name
        .replace(code, '')
        .replace(/\b(?:Modelo|Mod\.)/i, '')
        .replace(/^[\s:–—-]+|[\s:–—-]+$/g, '')
        .replace(/^\(([^()]*)\)$/, '$1');
    return rest || name;
}

/** Whether a piece of the notes only repeats a measure: its name, its values and nothing else. */
function repeats({ part, measure }: { part: string; measure: Measure }): boolean {
    const text = part.toLowerCase();
    const label = measure.label.toLowerCase();
    if (!text.startsWith(label)) return false;
    const rest = text.slice(label.length).replace(/^[\s:]+/, '');
    if (measure.kind === 'text') return rest === measure.text.toLowerCase();
    const values = measure.kind === 'range' ? [measure.min, measure.max] : measure.values;
    const plain = rest.replace(/(\d)\.(?=\d{3}\b)/g, '$1').replace(/(\d),(?=\d)/g, '$1.');
    const written = plain.match(/\d+(?:\.\d+)?/g) ?? [];
    return (
        written.length > 0 &&
        written.every((value) => values.includes(Number(value))) &&
        !/\p{L}/u.test(plain.replace(/\b(?:mm|cm|m|a|y|o|de|hasta|entre)\b/g, ''))
    );
}

/** What the notes say beyond the measures, which have their own place. */
function otherNotes({ notes, measures }: Model): string | null {
    if (notes === null) return null;
    const parts = notes
        .split(new RegExp(`\\s{2,}|\\s*(?:[·|]|//|\\n)\\s*|\\s*/?\\s*(?=\\b(?:${LABELS})\\b)`, 'i'))
        .map((part) => part.replace(/\s*medidas(?:\s+\p{L}+)?:\s*$/iu, '').trim())
        .filter((part) => part && !measures.some((measure) => repeats({ part, measure })));
    return parts.join(' · ') || null;
}

/** Models of a product, ready to be compared by their width when all of them have one. */
export function readModels({ models }: Pick<ProductPublicResponse, 'models'>): ModelTable {
    const limits = models.map(readWidth);
    const known = limits.filter((limit) => limit !== null);
    const isComparable = models.length > 1 && known.length === models.length;
    const heights = models.map(({ measures }) => measures.find(isHeight));
    const values = heights.flatMap((height) =>
        height?.kind === 'set' ? [inCentimetres(height)] : []
    );
    const allHeights = [
        ...new Set(values.flatMap((height) => (height.kind === 'set' ? height.values : [])))
    ].sort((one, other) => one - other);
    return {
        rows: models.map((model, index) => {
            const { id, name, code, measures } = model;
            const width = measures.find(({ label }) => /^ancho$/i.test(label));
            const height = heights[index];
            const limit = limits[index];
            return {
                id,
                fullName: name,
                name: shortName(model),
                code:
                    shortName(model) === name && code !== null && name.includes(code) ? null : code,
                width:
                    isComparable && limit && width
                        ? { ...limit, text: formatMeasure({ measure: inCentimetres(width) }) }
                        : null,
                height: height ? formatMeasure({ measure: inCentimetres(height) }) : null,
                measures: (isComparable
                    ? measures.filter((measure) => measure !== width && measure !== height)
                    : measures
                ).map(
                    (measure) =>
                        `${measure.label} ${formatMeasure({ measure: inCentimetres(measure) })}`
                ),
                notes: otherNotes(model)
            };
        }),
        widths: isComparable
            ? {
                  min: Math.min(...known.map(({ min }) => min)),
                  max: Math.max(...known.map(({ max }) => max))
              }
            : null,
        heights:
            models.length > 0 && values.length === models.length
                ? formatMeasure({
                      measure: { kind: 'set', label: 'Alto', values: allHeights, unit: 'cm' }
                  })
                : null
    };
}
