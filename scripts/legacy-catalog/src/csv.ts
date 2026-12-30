/** Escapes one cell and neutralises spreadsheet formulas. */
export const toCsvCell = ({ value }: { readonly value: string | number | null }): string => {
    const text = value === null ? '' : String(value);
    const safe = typeof value === 'string' && /^[\s]*[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

/** Serialises rows as UTF-8 CSV with a header and CRLF line endings. */
export const toCsv = <K extends string>(input: {
    readonly columns: readonly K[];
    readonly rows: readonly Readonly<Record<K, string | number | null>>[];
}): string => {
    const lines = input.rows.map((row) =>
        input.columns.map((column) => toCsvCell({ value: row[column] })).join(',')
    );
    return `\uFEFF${[input.columns.join(','), ...lines].join('\r\n')}\r\n`;
};
