import { describe, expect, it } from 'vitest';
import { toCsv } from '../src/csv.ts';
import { parseLabelledMeasures, parseMeasure } from '../src/measures.ts';
import { classifyUrl, ORIGIN, toPageUrl } from '../src/urls.ts';

describe('parseMeasure', () => {
    it.each([
        ['1000 a 1600 mm', { kind: 'range', min: 1000, max: 1600, unit: 'mm' }],
        ['204cm - 220cm - 230cm', { kind: 'set', values: [204, 220, 230], unit: 'cm' }],
        ['2043mm', { kind: 'set', values: [2043], unit: 'mm' }],
        ['70 - 90 cm', { kind: 'unparsed' }],
        ['138.5cmX75cm', { kind: 'unparsed' }],
        ['600, 700', { kind: 'unparsed' }],
        ['1,5 cm', { kind: 'unparsed', values: null }],
        ['600, 700 mm', { kind: 'set', values: [600, 700], unit: 'mm' }]
    ])('reads %s', (raw, expected) => {
        expect(parseMeasure({ label: 'Ancho', raw })).toMatchObject({ ...expected, raw });
    });
});

describe('parseLabelledMeasures', () => {
    it.each([
        ['Ancho: 750–1000 mm | Altura: 1900 mm', { kind: 'range', min: 750, max: 1000 }],
        ['Altura 1500 o 1900 mm', { kind: 'set', values: [1500, 1900] }],
        ['Medidas: · Ancho: 700–900 mm · Altura: 1900 mm.', { kind: 'range', min: 700, max: 900 }],
        [
            'Base: 1000 a 1500 mm (frontal) x 700 mm (lateral)  Altura: 1850 mm',
            { kind: 'unparsed', raw: '1000 a 1500 mm (frontal) x 700 mm (lateral)' }
        ],
        [
            'Base: 1000 (Fijo 400 / Móvil 600)  Altura: 1500 / 1900',
            { kind: 'unparsed', raw: '1000 (Fijo 400 / Móvil 600)' }
        ]
    ])('reads the first measure of %s', (text, expected) => {
        expect(parseLabelledMeasures({ text })[0]).toMatchObject(expected);
    });

    it('ignores labels used in prose', () => {
        expect(parseLabelledMeasures({ text: 'Base lista de fábrica.' })).toEqual([]);
    });
});

describe('toCsv', () => {
    it('neutralises formulas and escapes separators', () => {
        const csv = toCsv({
            columns: ['a', 'b'],
            rows: [
                { a: '=HYPERLINK("x")', b: 'uno, dos' },
                { a: ' @cmd', b: null },
                { a: -5, b: 'ñ' }
            ]
        });

        expect(csv).toBe('\uFEFFa,b\r\n"\'=HYPERLINK(""x"")","uno, dos"\r\n\' @cmd,\r\n-5,ñ\r\n');
    });
});

describe('toPageUrl', () => {
    it.each([
        ['/a/?page=2#x', `${ORIGIN}/a`],
        ['/media/a.pdf', null],
        ['/_next/static/x', null],
        ['https://example.com/', null],
        ['tel:123', null]
    ])('maps %s', (href, expected) => {
        expect(toPageUrl({ href, base: ORIGIN })).toBe(expected);
    });

    it('classifies catalog pages', () => {
        expect(classifyUrl({ url: `${ORIGIN}/aluplast-design/catalogo/x.html` })).toBe('product');
        expect(classifyUrl({ url: `${ORIGIN}/catalogo-de-aluminio-y-pvc/x` })).toBe('category');
    });
});
