import {
    attributeInsertSchema,
    type CurrentUserResponse,
    categoryInsertSchema,
    finishInsertSchema
} from '@repo/schemas';
import { Editor } from '@tiptap/react';
import type { FieldValues, Resolver } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import { MARKDOWN_EXTENSIONS, readMarkdown } from '../src/components/ui/MarkdownField.tsx';
import { categoryGroups, possibleParents } from '../src/features/catalog/category-groups.ts';
import { toContentQuery } from '../src/features/content/content.api.ts';
import { contentActions } from '../src/features/content/content-section.ts';
import { changedValues } from '../src/features/content/use-save-form.ts';
import { checkFile } from '../src/features/media/media.api.ts';
import { formResolver } from '../src/lib/form-messages.ts';
import { applyOrder, moveItem } from '../src/lib/order.ts';
import { toSlug } from '../src/lib/slug.ts';
import { toWebAddress } from '../src/lib/web-address.ts';

const permissions = { write: 'catalog:write', restore: 'catalog:restore' } as const;

const userWith = (granted: CurrentUserResponse['permissions']) =>
    ({ permissions: granted }) as CurrentUserResponse;

describe('contentActions', () => {
    const row = { id: '1', name: 'Uno', status: 'draft', deletedAt: null } as const;
    const deleted = { ...row, deletedAt: '2026-12-31T00:00:00.000Z' };

    it('follow the state and the permissions', () => {
        const editor = userWith(['catalog:read', 'catalog:write']);
        const admin = userWith(['catalog:read', 'catalog:write', 'catalog:restore']);
        const seller = userWith(['catalog:read']);

        expect(contentActions({ row, user: editor, permissions })).toEqual(['publish', 'trash']);
        expect(
            contentActions({ row: { ...row, status: 'published' }, user: editor, permissions })
        ).toEqual(['archive', 'trash']);
        expect(contentActions({ row, user: seller, permissions })).toEqual([]);
        expect(contentActions({ row: deleted, user: editor, permissions })).toEqual([]);
        expect(contentActions({ row: deleted, user: admin, permissions })).toEqual([
            'restore',
            'purge'
        ]);
    });
});

describe('content requests', () => {
    it('ask for the trash instead of a state', () => {
        expect(toContentQuery({ filters: { estado: 'trash', q: 'a' } })).toEqual({
            q: 'a',
            page: undefined,
            deleted: true
        });
        expect(toContentQuery({ filters: { estado: 'draft' } })).toMatchObject({ status: 'draft' });
    });

    it('send only the fields that changed', () => {
        const initial = { name: 'Uno', details: ['a'], tier: null };

        expect(changedValues({ initial, values: { ...initial, details: ['a'] } })).toEqual({});
        // The database gives back the keys of an object in its own order.
        expect(
            changedValues({
                initial: {
                    title: 'a',
                    link: { href: '/a/', label: 'A' },
                    figures: [{ b: 1, a: 2 }]
                },
                values: { title: 'b', link: { label: 'A', href: '/a/' }, figures: [{ a: 2, b: 1 }] }
            })
        ).toEqual({ title: 'b' });
        expect(changedValues({ initial, values: { ...initial, details: ['b'] } })).toEqual({
            details: ['b']
        });
    });
});

describe('order', () => {
    it('moves one item', () => {
        expect(moveItem({ items: ['a', 'b', 'c'], from: 0, to: 2 })).toEqual(['b', 'c', 'a']);
        expect(moveItem({ items: ['a', 'b', 'c'], from: 2, to: 0 })).toEqual(['c', 'a', 'b']);
    });

    it('keeps the rows that appeared and forgets the ones that are gone', () => {
        const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

        expect(applyOrder({ rows, ids: ['b', 'x', 'a'] }).map(({ id }) => id)).toEqual([
            'b',
            'a',
            'c'
        ]);
    });
});

describe('categories', () => {
    const rows = [
        { id: 'a', site: 'institutional', parentId: null, name: 'A' },
        { id: 'b', site: 'institutional', parentId: 'a', name: 'B' },
        { id: 'c', site: 'design', parentId: null, name: 'C' }
    ] as const;

    it('are sorted apart in each site and inside each one', () => {
        const groups = categoryGroups(rows).map(({ id, items }) => [
            id,
            items.map((item) => item.id)
        ]);

        expect(groups).toEqual([
            ['institutional', ['a']],
            ['a', ['b']],
            ['design', ['c']],
            ['c', []]
        ]);
    });

    it('only go inside a first level one of the same site', () => {
        const ids = (site: 'institutional' | 'design', id: string | null) =>
            possibleParents({ rows, site, id }).map((row) => row.id);

        expect(ids('institutional', null)).toEqual(['a']);
        expect(ids('institutional', 'a')).toEqual([]);
        expect(ids('design', null)).toEqual(['c']);
    });
});

describe('texts of the forms', () => {
    it('make an address from a name', () => {
        expect(toSlug({ text: '  Línea Mónaco: ñandú & Cía. ' })).toBe('linea-monaco-nandu-cia');
        expect(toSlug({ text: `${'a'.repeat(119)} b` })).toBe('a'.repeat(119));
        expect(toSlug({ text: '¡!' })).toBe('');
    });

    it('accept links as people write them, without the ones that run code', () => {
        const read = (text: string) => toWebAddress({ text });
        const code = ['javascript', 'alert(1)'].join(':');

        expect(read('ejemplo.com/a')).toBe('https://ejemplo.com/a');
        expect(read('http://ejemplo.com')).toBe('http://ejemplo.com');
        expect(read('ana@ejemplo.com')).toBe('mailto:ana@ejemplo.com');
        expect(read('/contacto/')).toBe('/contacto/');
        for (const text of ['', 'hola', code, '//otro.com', 'a b.com']) {
            expect(read(text), text).toBeNull();
        }
    });

    it('explain in Spanish what the shared schemas reject', async () => {
        const validate = async <TValues extends FieldValues>(
            resolver: Resolver<TValues>,
            values: unknown
        ) => {
            const options = { fields: {}, shouldUseNativeValidation: false };
            const { errors } = await resolver(values as TValues, undefined, options);
            return JSON.stringify(errors, (key, value) => (key === 'ref' ? undefined : value));
        };
        const [category, finish, attribute] = await Promise.all([
            validate(formResolver({ schema: categoryInsertSchema }), {
                site: 'design',
                name: 'a\nb',
                slug: 'Con Espacios',
                seoTitle: 'a\u0000'
            }),
            validate(formResolver({ schema: finishInsertSchema }), {
                kind: 'fabric',
                name: 'A',
                slug: 'a',
                colorHex: 'rojo',
                details: ['bien', 'a\u0000']
            }),
            validate(formResolver({ schema: attributeInsertSchema }), {
                key: 'Ñ',
                name: 'A',
                type: 'option'
            })
        ]);

        expect(category).toContain('minúsculas');
        expect(finish).toContain('#1a2b3c');
        expect(finish).toContain('no se pueden guardar');
        expect(attribute).toContain('minúsculas');
        expect([category, finish, attribute].join()).not.toMatch(/Must|Invalid/);
    });
});

describe('Markdown editor', () => {
    const open = (content: string) =>
        new Editor({ extensions: MARKDOWN_EXTENSIONS, content, contentType: 'markdown' });

    it('gives back the same text that it opened', () => {
        const text = [
            'Hola **negrita** y *cursiva*, con [un enlace](https://ejemplo.com/a_b).',
            '## Título',
            '### Subtítulo',
            '#### Nivel que la barra no ofrece',
            '- uno\n- dos\n  - adentro',
            '1. primero\n2. segundo',
            'Una línea\nseguida de otra',
            '> cita'
        ].join('\n\n');

        expect(readMarkdown({ editor: open(text) })).toBe(text);
    });

    it('does not turn typed symbols into format', () => {
        const editor = open('');
        editor.commands.insertContent({ type: 'text', text: '5 * 3 * 2, a_b_c y <b>' });

        const saved = readMarkdown({ editor }) ?? '';

        expect(open(saved).getText()).toBe('5 * 3 * 2, a_b_c y <b>');
    });

    it('is unknown without text', () => {
        expect(readMarkdown({ editor: open('') })).toBeNull();
    });
});

describe('checkFile', () => {
    it('explains the format and the size before sending anything', () => {
        const check = (type: string, size: number) =>
            checkFile({ file: { type, size }, kinds: ['image'] });

        expect(check('image/png', 10)).toBeNull();
        expect(check('image/gif', 10)).toContain('JPG, PNG, WebP o AVIF');
        expect(check('image/png', 16 * 1024 * 1024)).toContain('15 MB');
        expect(check('image/png', 0)).toContain('vacío');
    });
});
