/** Color that the native selector shows while there is none: it does not accept being empty. */
const NO_COLOR = '#ffffff';

/** Value for the native selector, which only understands complete colors in lowercase. */
export function toPickerColor({ color }: { readonly color: string | null }): string {
    return color !== null && /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : NO_COLOR;
}
