import type { Feature, ProductPublicResponse } from '@repo/schemas';
import { type RichNode, readRichText } from './rich-text.ts';

/** From this length on, a sentence does not work as a large text. */
const LARGE_TEXT = 220;
/** Up to this length, a feature is a datum and not an advantage that needs explaining. */
const SHORT_TEXT = 40;

export interface ProductDescription {
    /** First sentence, next to the name. */
    readonly lead: string | null;
    /** Second one, which opens its own section. */
    readonly statement: string | null;
    readonly rest: readonly RichNode[];
}

const textOf = (nodes: readonly RichNode[]): string =>
    nodes
        .map((node) =>
            node.kind === 'text' ? node.text : node.tag === 'br' ? ' ' : textOf(node.children)
        )
        .join('')
        .replace(/\s+/g, ' ')
        .trim();

const hasLink = (nodes: readonly RichNode[]): boolean =>
    nodes.some((node) => node.kind === 'element' && (node.tag === 'a' || hasLink(node.children)));

const splitSentences = (text: string): string[] => text.split(/(?<=[.!?…])\s+(?=[¿¡"«(]?\p{Lu})/u);

/** Text without accents, case or signs, to tell whether two say the same. */
const plain = (text: string): string =>
    text
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[^\p{L}\d]+/gu, ' ')
        .trim();

/**
 * Shares out the description between the start of the page and its own section, so no sentence is
 * read twice. What is not a plain paragraph, such as a list, stays whole.
 */
export function splitDescription({
    markdown,
    title
}: {
    readonly markdown: string | null;
    readonly title: string;
}): ProductDescription {
    // Some descriptions of the old site only have signs, to be told apart in a list.
    if (markdown === null || !/\p{L}/u.test(markdown)) {
        return { lead: null, statement: null, rest: [] };
    }
    const nodes = readRichText({ markdown, level: 3, title });
    const [first] = nodes;
    if (first?.kind === 'element' && first.tag === 'p' && isSame(textOf([first]), title)) {
        nodes.shift();
    }
    /** Takes the next sentence out of the first paragraph that is left. */
    const take = (): string | null => {
        const [next] = nodes;
        if (next?.kind !== 'element' || next.tag !== 'p' || hasLink([next])) return null;
        const [sentence = '', ...others] = splitSentences(textOf([next]));
        // Without a closing sign it is the title of what follows.
        if (!/[.!?…][»")]?$/.test(sentence)) return null;
        nodes.shift();
        if (others.length > 0) {
            nodes.unshift({
                kind: 'element',
                tag: 'p',
                children: [{ kind: 'text', text: others.join(' ') }]
            });
        }
        return sentence;
    };
    const lead = take();
    const [next] = nodes;
    const following = next ? (splitSentences(textOf([next]))[0] ?? '') : '';
    const statement = lead !== null && following.length <= LARGE_TEXT ? take() : null;
    return { lead, statement, rest: nodes };
}

const isSame = (one: string, other: string): boolean => plain(one) === plain(other);

export interface ProductFeatures {
    /** With a title and an explanation. */
    readonly advantages: readonly (Feature & { readonly title: string })[];
    /** With a title and a short value. */
    readonly data: readonly (Feature & { readonly title: string })[];
    /** Without a title. */
    readonly points: readonly string[];
}

/** Sorts the features by how the page shows them. The ones that name a line are its selector. */
export function sortFeatures({
    features,
    lines
}: Pick<ProductPublicResponse, 'features' | 'lines'>): ProductFeatures {
    const names = lines.map(({ name }) => plain(name).replace(/^linea /, ''));
    const isLine = ({ title, text }: Feature): boolean =>
        title !== null &&
        plain(title).startsWith('linea') &&
        names.includes(plain(text).replace(/^linea /, ''));
    const titled = features.flatMap((feature) =>
        feature.title === null || isLine(feature) ? [] : [{ ...feature, title: feature.title }]
    );
    return {
        advantages: titled.filter(({ text }) => text.length > SHORT_TEXT),
        data: titled.filter(({ text }) => text.length <= SHORT_TEXT),
        points: features.flatMap(({ title, text }) => (title === null ? [text] : []))
    };
}
