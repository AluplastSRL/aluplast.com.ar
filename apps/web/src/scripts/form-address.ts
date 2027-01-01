/** Address that a form asks for, without the fields that were left empty. */
export function formAddress({
    action,
    fields
}: {
    readonly action: string;
    readonly fields: Iterable<readonly [string, FormDataEntryValue]>;
}): string {
    const url = new URL(action);
    url.search = '';
    for (const [name, value] of fields) {
        if (typeof value === 'string' && value.trim() !== '') url.searchParams.append(name, value);
    }
    return url.href;
}
