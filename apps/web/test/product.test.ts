import type { ProductPublicResponse } from '@repo/schemas';
import { describe, expect, it } from 'vitest';
import { joinCombinations } from '../src/lib/product-combinations.ts';
import { acceptsMeasures, productFacts } from '../src/lib/product-facts.ts';
import { readModels } from '../src/lib/product-models.ts';
import { sortFeatures, splitDescription } from '../src/lib/product-text.ts';
import { colorPictures } from '../src/lib/product-view.ts';
import { fittingText } from '../src/scripts/product-models.ts';
import { file } from './support.ts';

type Model = ProductPublicResponse['models'][number];
type Finish = ProductPublicResponse['finishes'][number]['finish'];

const model = (values: Partial<Model>): Model => ({
    id: 'id',
    code: null,
    name: 'Modelo',
    measures: [],
    notes: null,
    ...values
});
const wide = (min: number, max: number) =>
    ({ kind: 'range', label: 'Ancho', min, max, unit: 'mm' }) as const;
const high = (...values: number[]) => ({
    kind: 'set' as const,
    label: 'Altura',
    values,
    unit: 'mm' as const
});
const finish = (id: string, kind: Finish['kind'], hasSwatch = false): Finish => ({
    id,
    kind,
    name: id,
    slug: id,
    series: null,
    details: [],
    colorHex: null,
    swatch: hasSwatch ? { ...file('image'), id: `muestra-${id}` } : null
});
const line = (name: string) => ({
    id: name,
    name,
    slug: name,
    tier: null,
    description: null,
    cover: null
});
const paragraph = (text: string) => ({
    kind: 'element',
    tag: 'p',
    children: [{ kind: 'text', text }]
});

describe('splitDescription', () => {
    const split = (markdown: string | null) => splitDescription({ markdown, title: 'Puerta' });

    it('reads each sentence in a single place', () => {
        expect(
            split('La **puerta** abre. Mide 1.900 mm de alto. Es firme. ¿Duda? Consulte.')
        ).toEqual({
            lead: 'La puerta abre.',
            statement: 'Mide 1.900 mm de alto.',
            rest: [paragraph('Es firme. ¿Duda? Consulte.')]
        });
    });

    it('leaves out the name of the product and goes on in the next paragraph', () => {
        expect(split('**Puerta**\n\nAbre.\n\nCierra.')).toEqual({
            lead: 'Abre.',
            statement: 'Cierra.',
            rest: []
        });
    });

    it('keeps whole what would lose something', () => {
        const long = `Cierra ${'muy '.repeat(60)}bien.`;

        expect(split(`Abre.\n\n${long}`)).toMatchObject({
            statement: null,
            rest: [paragraph(long)]
        });
        expect(split('- Uno\n- Dos')).toMatchObject({ lead: null, rest: [{ tag: 'ul' }] });
        expect(split('Vea [la guía](/guia/). Otra.')).toMatchObject({
            lead: null,
            rest: [{ tag: 'p' }]
        });
    });

    it('does not take a title for the first sentence', () => {
        expect(split('**DOS HOJAS**\n\nAbre fácil.')).toMatchObject({
            lead: null,
            rest: [{ tag: 'p' }, { tag: 'p' }]
        });
    });

    it('does not show the signs that somebody wrote instead of a text', () => {
        const empty = { lead: null, statement: null, rest: [] };

        expect(split('!!!')).toEqual(empty);
        expect(split('-')).toEqual(empty);
        expect(split(null)).toEqual(empty);
    });
});

describe('sortFeatures', () => {
    it('tells advantages, data and points, without repeating the lines', () => {
        const long = 'Una explicación que necesita más de cuarenta letras.';
        const features = [
            { title: 'Lìnea Alta Prestaciòn', text: 'Linea Mediterránea' },
            { title: 'Línea', text: 'Otra que no está cargada' },
            { title: 'Cierre', text: long },
            { title: 'Material', text: 'Aluminio' },
            { title: null, text: 'No ocupa lugar' }
        ];

        expect(sortFeatures({ features, lines: [line('Mediterránea')] })).toEqual({
            advantages: [features[2]],
            data: [features[1], features[3]],
            points: ['No ocupa lugar']
        });
    });
});

describe('readModels', () => {
    it('compares the models when all of them have a width', () => {
        const table = readModels({
            models: [
                model({
                    name: 'Modelo 5000-C — Puerta + Paño',
                    code: '5000-C',
                    measures: [wide(750, 1000), high(1900)],
                    notes: 'Ancho: 750 a 1000 mm  Altura: 1900 mm  Fabricación a medida.'
                }),
                model({ measures: [wide(1000, 1600), high(1600, 1900)] })
            ]
        });

        expect(table).toMatchObject({
            widths: { min: 750, max: 1600 },
            heights: '160 y 190 cm',
            rows: [
                {
                    name: 'Puerta + Paño',
                    fullName: 'Modelo 5000-C — Puerta + Paño',
                    code: '5000-C',
                    width: { min: 750, max: 1000, text: '75 a 100 cm' },
                    height: '190 cm',
                    notes: 'Fabricación a medida.'
                },
                { name: 'Modelo', notes: null }
            ]
        });
    });

    it('only lists the measures when a model cannot be compared', () => {
        const table = readModels({
            models: [
                model({ name: '8100-A', code: '8100-A', measures: [wide(750, 1000)] }),
                model({
                    measures: [{ kind: 'text', label: 'Base', text: '1000 mm (Fijo 300 mm)' }],
                    notes: 'Base 1000 mm (Fijo 300 mm)'
                })
            ]
        });

        expect(table).toMatchObject({
            widths: null,
            heights: null,
            rows: [
                { name: '8100-A', code: null, width: null, measures: ['Ancho 75 a 100 cm'] },
                { measures: ['Base 1000 mm (Fijo 300 mm)'], notes: null }
            ]
        });
    });

    it('does not lose what the comparison has no place for', () => {
        const depth = { kind: 'set', label: 'Profundidad', values: [800], unit: 'mm' } as const;
        const table = readModels({
            models: [
                model({
                    measures: [wide(700, 900), { ...wide(1800, 2100), label: 'Alto' }, depth],
                    notes: 'Ancho: 700 a 900 mm. Incluye toallero · Alto: 1.850 mm'
                }),
                model({ measures: [wide(1000, 1600)] })
            ]
        });

        expect(table.rows[0]).toMatchObject({
            height: '180 a 210 cm',
            measures: ['Profundidad 80 cm'],
            notes: 'Ancho: 700 a 900 mm. Incluye toallero · Alto: 1.850 mm'
        });
    });

    it('says how many fit', () => {
        expect(fittingText({ total: 1, width: '90' })).toBe('Entra 1 modelo en 90 cm.');
        expect(fittingText({ total: 6, width: '120,5' })).toBe('Entran 6 modelos en 120,5 cm.');
        expect(fittingText({ total: 0, width: '10' })).toContain('Ningún modelo');
    });
});

describe('facts of a product', () => {
    const models = readModels({
        models: [
            model({ measures: [wide(500, 700), high(1900)] }),
            model({ measures: [wide(750, 1600), high(1900)] })
        ]
    });

    it('starts with the measures, and names the line only if the title does not', () => {
        const product = {
            name: 'Línea 5000 - Puerta',
            attributes: [],
            lines: [line('Línea 5000')]
        };

        expect(productFacts({ product, models }).facts).toEqual([
            { name: 'Ancho', value: '50 a 160 cm' },
            { name: 'Alto', value: '190 cm' },
            { name: 'Modelos', value: '2' }
        ]);
        expect(
            productFacts({
                product: { ...product, name: 'NET: Gris', lines: [line('NET')] },
                models: readModels({ models: [] })
            }).facts
        ).toEqual([{ name: 'Línea', value: 'NET' }]);
    });

    it('leaves for later the data that does not fit, and keeps the performance', () => {
        const attribute = (name: string) => ({
            attributeId: name,
            key: name,
            name,
            unit: null,
            values: ['Sí']
        });
        const product = {
            name: 'Ventana',
            attributes: [attribute('Vidrio'), attribute('Mosquitero')],
            lines: [{ ...line('Mónaco'), tier: 'medium' as const }]
        };
        const { facts, others } = productFacts({ product, models });

        expect(facts.at(-1)).toEqual({ name: 'Línea', value: 'Mónaco, prestación media' });
        expect(others.map(({ name }) => name)).toEqual(['Vidrio', 'Mosquitero']);
    });

    it('does not ask the measures of a piece of furniture', () => {
        const categories = [{ id: 'id', name: 'Muebles', slug: 'muebles', parentId: null }];

        expect(acceptsMeasures({ requiresMeasures: false, categories })).toBe(false);
        expect(acceptsMeasures({ requiresMeasures: true, categories })).toBe(true);
        expect(acceptsMeasures({ requiresMeasures: false, categories: [] })).toBe(true);
    });
});

describe('joinCombinations', () => {
    const piece = (slug: string, ...finishes: Finish[]) => ({
        slug,
        finishes: finishes.map((item) => ({ finish: item, lineId: null }))
    });
    const [grey, black] = [finish('gris', 'structure'), finish('negro', 'structure')];
    const [linen, wool] = [finish('lino', 'fabric'), finish('lana', 'fabric')];

    it('gathers the same piece in other colors, each one with its page', () => {
        const joined = joinCombinations({
            products: [
                piece('a', grey, linen),
                piece('b', black, wool),
                piece('otro-sin-tela', black),
                piece('otro-con-dos', grey, black, linen)
            ]
        });

        expect(joined).toMatchObject({
            current: { structure: grey, fabric: linen },
            structures: [grey, black],
            fabrics: [wool, linen],
            pages: { 'gris lino': '/productos/a/', 'negro lana': '/productos/b/' }
        });
        expect(Object.keys(joined?.pages ?? {})).toHaveLength(2);
    });

    it('has nothing to choose with a single one', () => {
        expect(joinCombinations({ products: [piece('a', grey, linen)] })).toBeNull();
        expect(
            joinCombinations({
                products: [piece('a', grey), piece('b', black, wool), piece('c', grey, wool)]
            })
        ).toBeNull();
    });
});

describe('colorPictures', () => {
    it('has the samples of the colors that can be chosen', () => {
        const finishes = [
            finish('Gris Mate', 'structure', true),
            finish('Negro', 'structure'),
            finish('Lino', 'fabric', true)
        ].map((item) => ({ finish: item, lineId: null }));

        expect(colorPictures({ finishes })).toMatchObject([
            { finishId: 'Gris Mate', caption: 'Color gris mate' }
        ]);
    });
});
