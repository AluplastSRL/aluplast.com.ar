import { HTMLElement, type Node, NodeType, parse } from 'node-html-parser';

const stripAccents = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '');

/** Address segment of a name: lowercase words joined by hyphens. */
export const toSlug = ({ text }: { readonly text: string }): string =>
    stripAccents(text)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

const MAX_POST_SLUG = 80;

/**
 * Address of a post from its title, which can be a long sentence and have letters such as the bold
 * ones of Facebook. The migration `0003_news_pages` cuts the titles in the same way.
 */
export function toPostSlug({ title }: { readonly title: string }): string {
    const slug = toSlug({ text: title.normalize('NFKD') });
    if (slug === '') return 'publicacion';
    return slug.length > MAX_POST_SLUG ? slug.slice(0, MAX_POST_SLUG).replace(/-[^-]*$/, '') : slug;
}

/** Same key for spellings such as «Símil Cedro» and «Simil cedro». */
export const toMatchKey = ({ text }: { readonly text: string }): string =>
    toSlug({ text }).replaceAll('-', '');

/** The old site writes its category names in lowercase and capitalises them with styles. */
export const capitalize = ({ text }: { readonly text: string }): string => {
    const clean = text.trim();
    return clean.charAt(0).toUpperCase() + clean.slice(1);
};

const HEADINGS = /^H[1-6]$/;
const MAX_HEADING = 120;

/** Wraps a text without leaving spaces next to the marks, which would show them. */
const wrap = ({ text, mark }: { readonly text: string; readonly mark: string }): string => {
    const inner = text.trim();
    if (inner === '') return text;
    const start = text.slice(0, text.indexOf(inner));
    return `${start}${mark}${inner}${mark}${text.slice(start.length + inner.length)}`;
};

const inline = (node: Node): string => {
    if (node.nodeType === NodeType.TEXT_NODE) {
        return node.text.replace(/\s+/g, ' ').replace(/([\\*_[\]])/g, '\\$1');
    }
    if (!(node instanceof HTMLElement)) return '';
    const text = node.childNodes.map(inline).join('');
    if (node.tagName === 'STRONG' || node.tagName === 'B') return wrap({ text, mark: '**' });
    if (node.tagName === 'EM' || node.tagName === 'I') return wrap({ text, mark: '_' });
    if (node.tagName === 'BR') return '\n';
    return text;
};

/** Texts of the old editor as Markdown. What has no equivalent, such as underline, is dropped. */
export const htmlToMarkdown = ({ html }: { readonly html: string }): string | null => {
    const blocks: string[] = [];
    let loose = '';
    const add = (text: string): void => {
        // Two bold pieces in a row are one.
        const clean = text.replaceAll('****', '').trim();
        if (clean !== '') blocks.push(clean);
    };
    const flush = (): void => {
        add(loose);
        loose = '';
    };
    const visit = (node: Node): void => {
        const tag = node instanceof HTMLElement ? node.tagName : '';
        if (tag === 'UL' || tag === 'OL') {
            flush();
            const items = node.childNodes
                .map((item) => inline(item).trim())
                .filter((text) => text !== '');
            add(items.map((text) => `- ${text}`).join('\n'));
        } else if (tag === 'P' || tag === 'DIV') {
            flush();
            add(inline(node));
        } else if (HEADINGS.test(tag)) {
            flush();
            const text = inline(node);
            const title = text.replaceAll('**', '').replace(/\s+/g, ' ').trim();
            // Some products have their whole description inside a title.
            if (title.length > MAX_HEADING) add(text);
            else if (title !== '') blocks.push(`### ${title}`);
        } else {
            loose += inline(node);
        }
    };
    for (const node of parse(html).childNodes) visit(node);
    flush();
    return blocks.length === 0 ? null : blocks.join('\n\n');
};
