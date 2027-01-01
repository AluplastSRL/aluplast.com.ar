/** Longest summary that search engines usually show whole. */
const SUMMARY_LENGTH = 160;

/** Reads Markdown as the plain text that a visitor sees. */
export function toPlainText({ markdown }: { readonly markdown: string }): string {
    return markdown
        .replace(/!?\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, '$1')
        .replace(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/gm, '')
        .replace(/~~/g, '')
        .replace(/^\s*(?:#{1,6}|>|[-+*]|\d+\.)\s+/gm, '')
        .replace(/(?<!\\)(?:\*{1,3}|_{1,3}(?!\w)|(?<!\w)_{1,3}|`)/g, '')
        .replace(/\\([!-/:-@[-`{-~])/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
}

/** Cuts a text between words. */
function shorten(text: string): string {
    if (text.length <= SUMMARY_LENGTH) return text;
    const cut = text.slice(0, SUMMARY_LENGTH - 1);
    const end = cut.lastIndexOf(' ');
    return `${(end > 0 ? cut.slice(0, end) : cut).replace(/[\s,;:.]+$/, '')}…`;
}

/**
 * Metadata of a page when nobody wrote it: its name and the beginning of the first text with
 * any word. The panel shows it and the sites have to use it, so both say the same. The site only
 * replaces a description that is too short to explain the page.
 */
export function defaultSeo({
    name,
    texts
}: {
    readonly name: string;
    /** From the preferred one to the last one. */
    readonly texts: readonly (string | null | undefined)[];
}): { readonly title: string; readonly description: string | null } {
    const plain = texts
        .map((text) => toPlainText({ markdown: text ?? '' }))
        .find((text) => /\p{L}{3}/u.test(text));
    return { title: name.trim(), description: plain === undefined ? null : shorten(plain) };
}
