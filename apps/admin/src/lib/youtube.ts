const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']);

/** Identifier of a YouTube video, from its address or written alone. */
export function toYoutubeId({ text }: { readonly text: string }): string | null {
    const isId = (value: string | null | undefined): value is string =>
        typeof value === 'string' && /^[\w-]{11}$/.test(value);
    const clean = text.trim();
    if (isId(clean)) return clean;
    const address = /^https?:\/\//.test(clean) ? clean : `https://${clean}`;
    if (!URL.canParse(address)) return null;
    const url = new URL(address);
    if (!HOSTS.has(url.hostname)) return null;
    const parts = url.pathname.split('/').filter((part) => part !== '');
    // youtu.be/ID, youtube.com/watch?v=ID, /shorts/ID, /embed/ID and /live/ID
    const id = url.searchParams.get('v') ?? parts.at(-1);
    return isId(id) ? id : null;
}
