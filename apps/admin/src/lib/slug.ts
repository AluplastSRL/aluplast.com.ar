const MAX_LENGTH = 120;

/** Segment of an address made from a name: `Línea Mónaco` becomes `linea-monaco`. */
export function toSlug({ text }: { readonly text: string }): string {
    return text
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, MAX_LENGTH)
        .replace(/^-|-$/g, '');
}
