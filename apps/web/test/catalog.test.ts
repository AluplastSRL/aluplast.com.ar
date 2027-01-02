import type { ProductPublicResponse } from '@repo/schemas';
import { describe, expect, it } from 'vitest';
import { usefulFilters } from '../src/lib/catalog-filters.ts';
import {
    activeFilters,
    catalogHref,
    EMPTY_QUERY,
    productsPath,
    readCatalogQuery
} from '../src/lib/catalog-query.ts';
import { formatCount, formatMeasure, formatMoney } from '../src/lib/format.ts';
import { categorySections } from '../src/lib/navigation.ts';
import { cardNote } from '../src/lib/product-card.ts';
import {
    groupFinishes,
    nameVariant,
    notesCoverMeasures,
    sortFiles
} from '../src/lib/product-view.ts';
import { formAddress } from '../src/scripts/form-address.ts';
import { category, file } from './support.ts';

const read = (search: string) => readCatalogQuery({ params: new URLSearchParams(search) });
const path = '/catalogo/puertas/';

describe('readCatalogQuery', () => {
    it('reads the filters of the address', () => {
        expect(
            read(
                'q= vidrio &line=linea-2000&line=net&sort=-name&page=2&attr.tipo=embutir&attr.tipo=rebatir'
            )
        ).toEqual({
            q: 'vidrio',
            sort: '-name',
            page: 2,
            filters: { line: ['linea-2000', 'net'], 'attr.tipo': ['embutir', 'rebatir'] }
        });
    });

    it('ignores what makes no sense', () => {
        const search = `q=${'a'.repeat(101)}&line=No Vale&line=&sort=price&page=-1&attr.tipo=<b>&attr.=x&otro=1`;

        expect(read(search)).toEqual(EMPTY_QUERY);
    });
});

describe('addresses of the catalog', () => {
    it('leaves out what is not in use', () => {
        expect(catalogHref({ path, query: read('q=&line=&page=1') })).toBe(path);
        expect(catalogHref({ path, query: read('q=a&b&page=3') })).toBe(`${path}?q=a&page=3`);
    });

    it('asks the API for the category of the page', () => {
        expect(productsPath({ query: read('line=gamma'), category: 'puertas' })).toBe(
            '/products?line=gamma&category=puertas&pageSize=24'
        );
    });

    it('removes one filter at a time and goes back to the first page', () => {
        const facets = [
            {
                key: 'line',
                name: 'Línea',
                total: 1,
                values: [{ value: 'gamma', name: 'Gamma', count: 1 }]
            }
        ];

        const active = activeFilters({
            path,
            query: read('line=gamma&page=2&attr.tipo=a-b&attr.tipo=c'),
            facets
        });

        expect(active).toEqual([
            { name: 'Gamma', href: `${path}?attr.tipo=a-b&attr.tipo=c` },
            { name: 'a b', href: `${path}?line=gamma&attr.tipo=c` },
            { name: 'c', href: `${path}?line=gamma&attr.tipo=a-b` }
        ]);
    });

    it('does not send the empty fields of a form', () => {
        const fields = [
            ['q', ' '],
            ['line', 'gamma']
        ] as const;

        expect(formAddress({ action: 'http://localhost/catalogo/?q=a', fields })).toBe(
            'http://localhost/catalogo/?line=gamma'
        );
    });
});

describe('usefulFilters', () => {
    const facet = (name: string, total: number, counts: Readonly<Record<string, number>>) => ({
        key: name,
        name,
        total,
        values: Object.entries(counts).map(([value, count]) => ({ value, name: value, count }))
    });
    const namesOf = (all: ReturnType<typeof facet>[], search = '', sections: string[] = []) =>
        usefulFilters({ facets: all, all, query: read(search), sections }).map(({ name }) => name);

    it('leaves out the ones that do not divide the list', () => {
        const all = [
            facet('sirve', 9, { net: 6, soft: 3 }),
            facet('un-valor', 9, { net: 9 }),
            facet('uno-por-producto', 2, { a: 1, b: 1 }),
            facet('los-mismos', 6, { a: 6, b: 6 }),
            facet('secciones', 9, { 'Línea 2000': 5, 'Línea 2006': 4 })
        ];

        expect(namesOf(all, '', ['Todas', 'Línea 2000', 'Línea 2006', 'Otra'])).toEqual(['sirve']);
    });

    it('keeps the one in use, so it can be removed', () => {
        expect(namesOf([facet('line', 9, { net: 9 })], 'line=net')).toEqual(['line']);
    });

    it('decides with the whole list and counts with the one on screen', () => {
        const [filter] = usefulFilters({
            facets: [facet('line', 1, { net: 1 })],
            all: [facet('line', 9, { net: 6, soft: 2, otra: 1 })],
            query: read('line=soft'),
            sections: []
        });

        expect(filter).toMatchObject({
            chosen: 1,
            options: [
                { value: 'net', count: 1, isChosen: false },
                { value: 'soft', count: 0, isChosen: true }
            ]
        });
    });
});

describe('cardNote', () => {
    const product = {
        name: 'Línea 7100 - Esquinero',
        categories: [{ id: 'a', name: 'Mamparas', slug: 'mamparas', parentId: null }],
        lines: ['Línea 7100', 'Línea 8000'].map((name) => ({ id: name, name, slug: 'a' }))
    };

    it('does not repeat what the name says', () => {
        expect(cardNote({ product, showsCategory: false })).toBe('Línea 8000');
        expect(cardNote({ product, showsCategory: true })).toBe('Mamparas');
        expect(cardNote({ product: { ...product, lines: [] }, showsCategory: false })).toBeNull();
    });
});

describe('categorySections', () => {
    const parent = category({ id: 'a', slug: 'a', productCount: 3 });
    const child = category({ id: 'b', slug: 'b', parentId: 'a', productCount: 2 });
    const empty = category({ id: 'c', slug: 'c', parentId: 'a', productCount: 0 });
    const alone = category({ id: 'd', slug: 'd' });
    const categories = [parent, child, empty, alone];
    const hrefsFor = (current: typeof parent | null) =>
        categorySections({ categories, category: current }).map(({ href, isCurrent }) => [
            href,
            isCurrent
        ]);

    it('offers the sections with products, from the category and from any of them', () => {
        expect(hrefsFor(parent)).toEqual([
            ['/catalogo/a/', true],
            ['/catalogo/b/', false]
        ]);
        expect(hrefsFor(child)).toEqual([
            ['/catalogo/a/', false],
            ['/catalogo/b/', true]
        ]);
        expect(hrefsFor(alone)).toEqual([]);
        expect(hrefsFor(null)).toEqual([]);
    });
});

describe('texts of a product', () => {
    it('writes measures, prices and counts as they are read here', () => {
        const base = { label: 'Ancho', unit: 'mm' } as const;

        expect(formatMeasure({ measure: { ...base, kind: 'range', min: 600, max: 2000 } })).toBe(
            '600 a 2.000 mm'
        );
        expect(formatMeasure({ measure: { ...base, kind: 'set', values: [600, 700, 830] } })).toBe(
            '600, 700 y 830 mm'
        );
        const priceOf = (amount: number) =>
            formatMoney({ money: { amount, currency: 'ARS' } }).replace(/\s/g, ' ');
        expect(priceOf(12_345_600)).toBe('$ 123.456');
        expect(priceOf(150)).toBe('$ 1,50');
        expect(formatCount({ total: 1 })).toBe('1 producto');
    });

    it('does not repeat the measures that the notes already say', () => {
        const measures = [
            { kind: 'set', label: 'Base', values: [800], unit: 'mm' },
            { kind: 'set', label: 'Altura', values: [1600, 2000], unit: 'mm' }
        ] as const;
        const covers = (notes: string | null) =>
            notesCoverMeasures({
                notes,
                measures: measures.map((measure) => ({ ...measure, values: [...measure.values] }))
            });

        expect(covers('Base 800 mm · Altura 1.600/2000 mm')).toBe(true);
        expect(covers('Base 800 mm')).toBe(false);
        expect(covers('800 x 1600/2000 mm')).toBe(false);
        const twice = ['Base', 'Fondo'].map((label) => ({
            kind: 'set' as const,
            label,
            values: [800],
            unit: 'mm' as const
        }));
        expect(notesCoverMeasures({ notes: 'Base y fondo: 800 mm', measures: twice })).toBe(false);
        expect(covers(null)).toBe(false);
    });
});

describe('sortFiles', () => {
    const line = (id: string) => ({
        id,
        name: id,
        slug: id,
        tier: null,
        description: null,
        cover: null
    });
    const entry = (id: string, lineId: string | null, kind: 'image' | 'document') => ({
        media: { ...file(kind), id },
        role: 'gallery' as const,
        lineId,
        variantId: null
    });

    it('shows each file once and says which line a document is about', () => {
        const files = sortFiles({
            lines: [line('Gamma'), line('Mónaco')],
            media: [
                entry('foto', 'Gamma', 'image'),
                entry('foto', 'Mónaco', 'image'),
                entry('a', 'Gamma', 'document'),
                entry('a', 'Mónaco', 'document'),
                entry('b', 'Gamma', 'document'),
                entry('c', null, 'document'),
                entry('d', null, 'document')
            ]
        });

        expect(files.pictures.map(({ lineIds }) => lineIds)).toEqual([['Gamma', 'Mónaco']]);
        expect(files.documents.map(({ name }) => name)).toEqual([
            'Ficha técnica, Gamma, Mónaco',
            'Ficha técnica, Gamma',
            'Ficha técnica 1',
            'Ficha técnica 2'
        ]);
    });
});

describe('finishes of a product', () => {
    const finish = (id: string, kind: 'structure' | 'fabric', series: string | null) => ({
        id,
        kind,
        name: id,
        slug: id,
        series,
        details: [],
        colorHex: null,
        swatch: null
    });
    const black = finish('negro', 'structure', 'Serie T');
    const white = finish('blanco', 'structure', null);
    const grey = finish('gris', 'fabric', null);
    const finishes: ProductPublicResponse['finishes'] = [
        { finish: black, lineId: 'gamma' },
        { finish: black, lineId: 'monaco' },
        { finish: white, lineId: 'gamma' },
        { finish: white, lineId: null },
        { finish: grey, lineId: null }
    ];

    it('offers each one once, with the lines that have it', () => {
        expect(groupFinishes({ finishes })).toEqual([
            {
                kind: 'structure',
                title: 'Color',
                series: [
                    {
                        name: 'Serie T',
                        options: [{ finish: black, lineIds: ['gamma', 'monaco'] }]
                    },
                    { name: null, options: [{ finish: white, lineIds: null }] }
                ]
            },
            {
                kind: 'fabric',
                title: 'Tela',
                series: [{ name: null, options: [{ finish: grey, lineIds: null }] }]
            }
        ]);
    });

    it('names a combination after what it is made of', () => {
        const variant = {
            id: 'id',
            name: null,
            lineId: null,
            availability: 'available',
            finishes: [
                { id: 'negro', kind: 'structure' },
                { id: 'gris', kind: 'fabric' }
            ],
            price: null,
            taxIncluded: null
        } as const;
        const product = { finishes, lines: [] };

        expect(
            nameVariant({ variant: { ...variant, finishes: [...variant.finishes] }, product })
        ).toBe('negro, gris');
    });
});
