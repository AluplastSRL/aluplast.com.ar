import { marked, type Token } from 'marked';

export type RichTag =
    | 'p'
    | 'h2'
    | 'h3'
    | 'h4'
    | 'h5'
    | 'h6'
    | 'ul'
    | 'ol'
    | 'li'
    | 'blockquote'
    | 'hr'
    | 'br'
    | 'strong'
    | 'em'
    | 's'
    | 'code'
    | 'a';

/** Piece of a long text. It only has what the site knows how to show: never raw HTML. */
export type RichNode =
    | { readonly kind: 'text'; readonly text: string }
    | {
          readonly kind: 'element';
          readonly tag: RichTag;
          readonly href?: string;
          readonly start?: number;
          readonly children: readonly RichNode[];
      };

const HEADINGS = ['h2', 'h3', 'h4', 'h5', 'h6'] as const;
const WRAPPERS: Readonly<Record<string, RichTag>> = {
    strong: 'strong',
    em: 'em',
    del: 's',
    paragraph: 'p',
    blockquote: 'blockquote'
};
const INTERNAL = 'http://site.invalid';
const SAFE_PROTOCOLS = ['http:', 'https:', 'mailto:', 'tel:'];
const ENTITIES: Readonly<Record<string, string>> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&nbsp;': '\u00a0'
};

const textNode = (text: string): RichNode => ({
    kind: 'text',
    text: text.replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (entity) => ENTITIES[entity] ?? entity)
});

/** Address of a link, or `null` if following it could run code or hide where it goes. */
export function safeHref({ href }: { readonly href: string }): string | null {
    try {
        // Resolved as a browser does: `//host`, `/\host` or a hidden tab lead to another site.
        if (/^[/#]/.test(href)) {
            return new URL(href, INTERNAL).origin === INTERNAL ? href : null;
        }
        return SAFE_PROTOCOLS.includes(new URL(href).protocol) ? href : null;
    } catch {
        return null;
    }
}

/** Translates what the parser read. What the site does not know how to show stays as text. */
function translate({
    tokens,
    shift
}: {
    readonly tokens: readonly Token[];
    readonly shift: number;
}): RichNode[] {
    return tokens.flatMap((token): readonly RichNode[] => {
        const children = translate({
            tokens: 'tokens' in token && token.tokens ? token.tokens : [],
            shift
        });
        const wrapper = WRAPPERS[token.type];
        if (wrapper) return [{ kind: 'element', tag: wrapper, children }];
        switch (token.type) {
            case 'space':
            case 'def':
                return [];
            case 'html':
                if (/^<br\s*\/?>$/i.test(token.text)) {
                    return [{ kind: 'element', tag: 'br', children: [] }];
                }
                return token.block ? [textNode(String(token.text).replace(/<[^>]*>/g, ' '))] : [];
            case 'heading': {
                const tag = HEADINGS[Math.min(token.depth - shift, HEADINGS.length - 1)] ?? 'h6';
                return [{ kind: 'element', tag, children }];
            }
            case 'list':
                return [
                    {
                        kind: 'element',
                        tag: token.ordered ? 'ol' : 'ul',
                        ...(token.ordered && { start: Number(token.start) }),
                        children: translate({ tokens: token.items, shift })
                    }
                ];
            case 'list_item':
                return [{ kind: 'element', tag: 'li', children }];
            case 'hr':
            case 'br':
                return [{ kind: 'element', tag: token.type, children: [] }];
            case 'codespan':
                return [{ kind: 'element', tag: 'code', children: [textNode(token.text)] }];
            case 'link': {
                const href = safeHref({ href: token.href });
                return href === null ? children : [{ kind: 'element', tag: 'a', href, children }];
            }
            default:
                return children.length > 0
                    ? children
                    : [textNode('text' in token ? String(token.text) : token.raw)];
        }
    });
}

/**
 * Reads the Markdown written in the panel. Its highest heading becomes `level`, so the titles
 * follow the ones of the page. A first heading equal to `title` is left out.
 */
export function readRichText({
    markdown,
    level,
    title
}: {
    readonly markdown: string;
    readonly level: 2 | 3;
    readonly title?: string;
}): RichNode[] {
    const tokens: Token[] = [...marked.lexer(markdown)];
    const [first] = tokens;
    const isRepeated =
        first?.type === 'heading' &&
        String(first.text).replace(/[*_]/g, '').trim().toLowerCase() ===
            title?.trim().toLowerCase();
    if (isRepeated) tokens.shift();
    const depths = tokens.flatMap((token) =>
        token.type === 'heading' ? [Number(token.depth)] : []
    );
    return translate({ tokens, shift: Math.min(...depths, 6) - (level - 2) });
}
