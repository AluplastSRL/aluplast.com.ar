/**
 * Reads a number as people write it in Argentina: `1.500` is one thousand five hundred and
 * `1,5` is one and a half. `0.500` is a half, because thousands never start with zero. `null` means empty and `NaN` that it is not a number.
 */
export function parseNumber({
    text,
    decimals = 6
}: {
    readonly text: string;
    /** Decimals that are accepted. More than that is not rounded in silence. */
    readonly decimals?: number;
}): number | null {
    const clean = text.replace(/\s/g, '');
    if (clean === '') return null;
    const withoutThousands = /^-?[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?$/.test(clean)
        ? clean.replaceAll('.', '')
        : clean;
    const normal = withoutThousands.replace(',', '.');
    if (!/^-?\d+(?:\.\d+)?$/.test(normal)) return Number.NaN;
    if ((normal.split('.')[1]?.length ?? 0) > decimals) return Number.NaN;
    return Number(normal);
}

/** Writes a number so that `parseNumber` reads the same one. */
export function formatNumber({
    value,
    hasThousands = false
}: {
    readonly value: number | null;
    readonly hasThousands?: boolean;
}): string {
    if (value === null || Number.isNaN(value)) return '';
    return new Intl.NumberFormat('es-AR', {
        useGrouping: hasThousands,
        maximumFractionDigits: 6
    }).format(value);
}

/** Reads `60; 70,5; 80`. A comma only separates when a space follows it. */
export function parseNumberList({ text }: { readonly text: string }): number[] {
    return text
        .split(/\s*;\s*|,?\s+/)
        .filter((part) => part !== '')
        .map((part) => parseNumber({ text: part }) ?? Number.NaN);
}

export const formatNumberList = ({ values }: { readonly values: readonly number[] }): string =>
    values.map((value) => formatNumber({ value })).join('; ');
