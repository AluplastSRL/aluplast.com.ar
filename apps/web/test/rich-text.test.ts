import { describe, expect, it } from 'vitest';
import { type RichNode, readRichText, safeHref } from '../src/lib/rich-text.ts';

/** Writes the pieces in a compact way, to compare them at a glance. */
const draw = (nodes: readonly RichNode[]): string =>
    nodes
        .map((node) =>
            node.kind === 'text'
                ? node.text
                : `[${node.tag}${node.href ? ` ${node.href}` : ''}:${draw(node.children)}]`
        )
        .join('');
const read = (markdown: string, title?: string) =>
    draw(readRichText({ markdown, level: 2, ...(title && { title }) }));

describe('readRichText', () => {
    it('reads what the editor of the panel writes', () => {
        expect(read('**Uno** y *dos*\n\n- a\n- b\n\n> cita\n\n---')).toBe(
            '[p:[strong:Uno] y [em:dos]][ul:[li:a][li:b]][blockquote:[p:cita]][hr:]'
        );
        expect(read('Vidrio \\* &amp; marco')).toBe('[p:Vidrio * & marco]');
    });

    it('fits the headings under the title of the page and does not repeat it', () => {
        expect(read('### Puerta Balcón\n\n#### Opciones\n\n##### Dos', 'Puerta balcón')).toBe(
            '[h2:Opciones][h3:Dos]'
        );
        expect(read('### Puerta\n\n#### Opciones', 'Otra')).toBe('[h2:Puerta][h3:Opciones]');
        expect(read('Sin títulos', 'Sin títulos')).toBe('[p:Sin títulos]');
    });

    it('never lets HTML or a link that runs code through', () => {
        expect(read('<script>alert(1)</script>\n\nHola <b onclick="x">vos</b>')).not.toContain('<');
        expect(read('[clic](javascript:alert(1)) y [ver](/catalogo/)')).toBe(
            '[p:clic y [a /catalogo/:ver]]'
        );
        expect(read('Uno<br>Dos')).toBe('[p:Uno[br:]Dos]');
        expect(read('![foto](http://localhost/a.png)')).toBe('[p:foto]');
    });
});

describe('safeHref', () => {
    it('accepts pages of the site and known protocols', () => {
        const allowed = ['/a/', '#b', 'https://example.com/', 'mailto:a@example.com', 'tel:+54'];
        expect(allowed.filter((href) => safeHref({ href }) === href)).toEqual(allowed);

        const rejected = [
            '//evil.test',
            '/\\evil.test',
            '/\t/evil.test',
            'JavaScript:x',
            ' javascript:x',
            'data:x',
            'a'
        ];
        expect(rejected.filter((href) => safeHref({ href }) !== null)).toEqual([]);
    });
});
