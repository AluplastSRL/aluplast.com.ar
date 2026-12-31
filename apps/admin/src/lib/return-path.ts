/**
 * Accepts only addresses inside the panel. Browsers read `//` and `/\` as another site,
 * so a link could use them to send the user away after signing in.
 */
export function safeReturnPath({ path }: { readonly path: string | undefined }): string {
    const base = 'http://panel.invalid';
    if (path === undefined || !path.startsWith('/') || !URL.canParse(path, base)) return '/';
    const url = new URL(path, base);
    const target = `${url.pathname}${url.search}`;
    // `/.//other.com` stays in the base but its path would be read as another site.
    return url.origin === base && !target.startsWith('//') ? target : '/';
}
