/**
 * What the browser lets a page of the panel load and run. Code only comes from the panel, so
 * a text with a script inside cannot run it. Styles written in the page are allowed because
 * the text editor, the windows and the lists that are sorted by dragging add their own.
 *
 * `blob:` shows a picture that was chosen and not sent yet.
 *
 * With another storage for the files, add its address to `img-src` and `connect-src`.
 */
export function contentPolicy({
    nonce,
    apiUrl
}: {
    readonly nonce: string;
    readonly apiUrl: string;
}): string {
    const { origin } = new URL(apiUrl);
    return [
        "default-src 'self'",
        `script-src 'self' 'nonce-${nonce}'`,
        "style-src 'self' 'unsafe-inline'",
        `img-src 'self' data: blob: ${origin}`,
        `connect-src 'self' ${origin}`,
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'"
    ].join('; ');
}
