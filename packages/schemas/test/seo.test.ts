import { describe, expect, it } from 'vitest';
import { defaultSeo, lineInsertSchema } from '../src/index.ts';

describe('defaultSeo', () => {
    it('uses the name and the first text, without its format', () => {
        const body =
            '## Título\n\nTexto **fuerte** con [un enlace](https://ejemplo.com/a_b).\n- 5 \\* 3';

        expect(defaultSeo({ name: ' Puerta ', texts: [null, ' ', body, 'Otro'] })).toEqual({
            title: 'Puerta',
            description: 'Título Texto fuerte con un enlace. 5 * 3'
        });
    });

    it('takes out rules, crossed out text and links with parentheses', () => {
        const body = 'Uno\n\n---\n\n~~dos~~ [tres](https://ejemplo.com/(a))';

        expect(defaultSeo({ name: 'a', texts: [body] }).description).toBe('Uno dos tres');
    });

    it('keeps the names that have an underscore', () => {
        expect(defaultSeo({ name: 'a', texts: ['uno_dos_tres y _cuatro_'] }).description).toBe(
            'uno_dos_tres y cuatro'
        );
    });

    it('cuts a long text between words', () => {
        const { description } = defaultSeo({ name: 'a', texts: ['palabra '.repeat(40)] });

        expect(description?.length).toBeLessThanOrEqual(160);
        expect(description).toMatch(/palabra…$/);
    });

    it('skips a text that says nothing', () => {
        expect(defaultSeo({ name: 'a', texts: ['!!', '**-**', 'Puerta'] }).description).toBe(
            'Puerta'
        );
    });

    it('has no description when nothing was written', () => {
        expect(defaultSeo({ name: 'a', texts: [null, undefined, ''] }).description).toBeNull();
    });
});

describe('sites of a line', () => {
    const line = { name: 'A', slug: 'a' };

    it('are at least one, without repeating', () => {
        const accepts = (sites: unknown) => lineInsertSchema.safeParse({ ...line, sites }).success;

        expect(accepts(['design'])).toBe(true);
        expect(accepts([])).toBe(false);
        expect(accepts(['design', 'design'])).toBe(false);
        expect(accepts(['otro'])).toBe(false);
    });
});
