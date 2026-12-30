import type { Measure } from './schemas.ts';

const NUMBER_LIST = String.raw`\d+(?:\s*(?:mm|cm))?(?:\s*(?:a|o|–|-|/|,)\s*\d+(?:\s*(?:mm|cm))?)*`;
const LABEL = /\b(Ancho|Alto|Altura|Base|Largo|Profundidad)\s*:?\s*(?=\d)/gi;

/**
 * Reads a published measurement. Anything ambiguous (decimals, mixed or missing
 * units, two values joined by a hyphen) stays `unparsed` with its original text.
 */
export const parseMeasure = (input: { readonly label: string; readonly raw: string }): Measure => {
    const raw = input.raw.trim();
    const unparsed: Measure = {
        label: input.label,
        kind: 'unparsed',
        min: null,
        max: null,
        values: null,
        unit: null,
        raw
    };
    const units = new Set([...raw.matchAll(/mm|cm/gi)].map(([unit]) => unit.toLowerCase()));
    const hasDecimalComma = /\d,\d/.test(raw);
    if (hasDecimalComma || units.size !== 1 || !new RegExp(`^${NUMBER_LIST}$`, 'i').test(raw)) {
        return unparsed;
    }
    const unit = units.has('mm') ? 'mm' : 'cm';
    const values = [...raw.matchAll(/\d+/g)].map(([value]) => Number(value));
    const [first, second] = values;
    const separators = new Set(
        [...raw.replace(/mm|cm/gi, '').matchAll(/[ao\-–/,]/gi)].map(([value]) => value)
    );
    if (separators.size > 1 || first === undefined) {
        return unparsed;
    }
    if (separators.has('a') || separators.has('–')) {
        return values.length === 2 && second !== undefined && first < second
            ? { ...unparsed, kind: 'range', min: first, max: second, unit }
            : unparsed;
    }
    if (separators.has('-') && values.length === 2) {
        return unparsed;
    }
    return { ...unparsed, kind: 'set', values, unit };
};

/**
 * Reads labelled measurements such as `Ancho: 1000 a 1600 mm Altura: 1600 / 2000 mm`.
 * A value followed by a qualifier, such as `(frontal) x 700 mm`, stays unparsed.
 */
export const parseLabelledMeasures = ({ text }: { readonly text: string }): Measure[] => {
    const labels = [...text.matchAll(LABEL)];
    return labels.map((match, index) => {
        const label = match[1] ?? '';
        const segment = text.slice(match.index + match[0].length, labels[index + 1]?.index).trim();
        const value = new RegExp(`^${NUMBER_LIST}`, 'i').exec(segment)?.[0] ?? '';
        const isQualified = /^\s*[(\d.x–-]/i.test(
            segment.slice(value.length).replace(/^\.\s*$/, '')
        );
        return parseMeasure({ label, raw: isQualified ? segment.replace(/[\s/|·]+$/, '') : value });
    });
};
