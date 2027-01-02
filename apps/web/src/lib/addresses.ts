import { pageHref } from './content.ts';

/**
 * Address of a page for search engines: the public one, without filters nor campaign marks.
 * `page` is the one that the list understood, so any other page ignores that parameter.
 */
export const canonicalUrl = ({
    path,
    page,
    webUrl
}: {
    readonly path: string;
    readonly page: number;
    readonly webUrl: string;
}): string => new URL(pageHref({ path, page }), webUrl).href;

/** Whether the address asks for a part of a list, which must not appear in a search engine. */
export const isFiltered = ({ url }: { readonly url: URL }): boolean =>
    [...url.searchParams.keys()].some((key) =>
        /^(?:q|sort|line|structure|fabric|attr\..+)$/.test(key)
    );

/** Path as it is compared with the redirects, or `null` if it is not well written. */
const decode = (path: string): string | null => {
    try {
        return decodeURIComponent(path);
    } catch {
        return null;
    }
};

/** New address of a page that changed, with the parameters that the visitor brought. */
export function findRedirect({
    url,
    redirects
}: {
    readonly url: URL;
    readonly redirects: readonly { readonly fromPath: string; readonly toPath: string }[];
}): string | null {
    const asked = decode(url.pathname);
    if (asked === null) return null;
    const match = redirects.find(({ fromPath }) => decode(fromPath) === asked);
    if (!match) return null;
    const { pathname } = new URL(match.toPath, url.origin);
    // To itself written in another way, or to another site.
    if (decode(pathname) === asked || /^\/(?:\/|%2f|%5c)/i.test(pathname)) return null;
    return `${pathname}${url.search}`;
}
