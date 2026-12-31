/**
 * Path of a site as the sites use it: with its final slash. Files, such as `/a.pdf`, other
 * websites and paths with a query or an anchor stay as they were written.
 */
export function withFinalSlash({ text }: { readonly text: string }): string {
    const typed = text.trim();
    const isPage = /^\/[^?#]*$/.test(typed) && !/\.[^/]*$/.test(typed);
    return isPage && !typed.endsWith('/') ? `${typed}/` : typed;
}

/** Path of an address copied from the browser. Any other text stays the same. */
export function toSitePath({ text }: { readonly text: string }): string {
    const typed = text.trim();
    const url = /^https?:\/\//i.test(typed) && URL.canParse(typed) ? new URL(typed) : null;
    // Without its query it would be another address, so the person has to decide.
    const isPlain = url !== null && url.search === '' && url.hash === '';
    return withFinalSlash({ text: isPlain ? url.pathname : typed });
}
