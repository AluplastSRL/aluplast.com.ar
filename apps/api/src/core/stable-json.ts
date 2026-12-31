/** JSON text that does not depend on the order of the keys, to compare or hash values. */
export function stableJson(value: unknown): string {
    return (
        JSON.stringify(value, (_key, entry: unknown) =>
            typeof entry === 'object' && entry !== null && !Array.isArray(entry)
                ? Object.fromEntries(
                      Object.entries(entry).sort(([first], [second]) => (first < second ? -1 : 1))
                  )
                : entry
        ) ?? 'null'
    );
}
