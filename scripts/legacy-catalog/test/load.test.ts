import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    branchInsertSchema,
    categoryInsertSchema,
    faqInsertSchema,
    finishInsertSchema,
    lineInsertSchema,
    newsItemInsertSchema,
    partnerInsertSchema,
    productInsertSchema,
    productModelInsertSchema,
    projectInsertSchema,
    type Site,
    serviceInsertSchema
} from '@repo/schemas';
import { describe, expect, it } from 'vitest';
import { readType } from '../src/load/files.ts';
import { createLoadPlan, readManifests } from '../src/load/index.ts';
import { readOpeningLines } from '../src/load/opening-choices.ts';
import { readOpening } from '../src/load/openings.ts';
import { parseDate } from '../src/load/plan-content.ts';
import { parseTarget } from '../src/load/target.ts';
import { htmlToMarkdown, toPostSlug, toSlug } from '../src/load/text.ts';

const DATA = join(fileURLToPath(new URL('../../..', import.meta.url)), 'data/legacy');
const { catalog, content } = createLoadPlan({ manifests: await readManifests({ dir: DATA }) });
const ID = '0190a0a0-0000-7000-8000-000000000001';

describe('parseTarget', () => {
    it.each([
        ['http://localhost:4324', true],
        ['http://127.0.0.1:4324/', true],
        ['https://api.staging.example.com', false],
        ['https://api-staging.example.com', false]
    ])('accepts %s', (url, isLocal) => {
        expect(parseTarget({ url }).isLocal).toBe(isLocal);
    });

    it.each([
        'https://aluplast.com.ar',
        'https://api.aluplast.com.ar',
        'http://api.staging.example.com',
        'https://staging.com',
        'https://example.dev',
        'https://pruebas.com.ar',
        'https://aluplast-dev.com.ar',
        'https://api.example.com/staging',
        'https://localhost.example.com'
    ])('refuses %s', (url) => {
        expect(() => parseTarget({ url })).toThrow('Rechazado');
    });
});

describe('texts', () => {
    it('keeps the format that the panel can edit', () => {
        const html =
            '<h3><strong>Título</strong></h3><p>Con&nbsp;<strong>aluminio&nbsp;</strong><strong>100%</strong> y <em>tela</em>.</p><ul><li>Uno</li><li>Dos*</li></ul><p><br></p>';

        expect(htmlToMarkdown({ html })).toBe(
            '### Título\n\nCon **aluminio** **100%** y _tela_.\n\n- Uno\n- Dos\\*'
        );
        expect(htmlToMarkdown({ html: '<p>&nbsp;</p>' })).toBeNull();
        const long = 'Un texto largo. '.repeat(10).trim();
        expect(htmlToMarkdown({ html: `<h1>${long}</h1>` })).toBe(long);
    });

    it('reads names, dates and types', () => {
        expect(toSlug({ text: 'Símil Roble – Oscuro' })).toBe('simil-roble-oscuro');
        expect(parseDate({ text: '01 de diciembre de 2026' })).toBe('2026-12-01T15:00:00.000Z');
        expect(parseDate({ text: 'ayer' })).toBeNull();
        expect(readType({ bytes: Buffer.from('%PDF-1.7') })?.kind).toBe('document');
        expect(readType({ bytes: Buffer.from('<html>') })).toBeNull();
    });
});

describe('plan', () => {
    it('has the shapes that the API accepts', () => {
        const image = { coverMediaId: ID };
        for (const { values } of catalog.categories) categoryInsertSchema.parse(values);
        for (const values of catalog.lines) lineInsertSchema.parse(values);
        for (const { values } of catalog.finishes) finishInsertSchema.parse(values);
        for (const { values, models } of catalog.products) {
            productInsertSchema.parse(values);
            for (const model of models) productModelInsertSchema.parse(model);
        }
        for (const { values } of content.projects) projectInsertSchema.parse(values);
        for (const values of content.news) newsItemInsertSchema.parse(values);
        for (const { values } of content.services) {
            serviceInsertSchema.parse({ ...values, ...image });
        }
        for (const values of content.faqs) faqInsertSchema.parse(values);
        for (const values of content.branches) branchInsertSchema.parse(values);
        for (const { values } of content.partners) {
            partnerInsertSchema.parse({ ...values, logoMediaId: ID });
        }
    });

    it('knows in which sites each line and color is used', () => {
        const colorsOf = (site: Site) =>
            new Set(
                catalog.finishes
                    .filter(({ values }) => values.sites?.includes(site))
                    .map(({ values }) => values.slug)
            );
        const [inDesign, inOpenings] = [colorsOf('design'), colorsOf('institutional')];

        // Listed in its page of materials, which is outside the catalog.
        expect(inDesign.has('anodizado-natural')).toBe(true);
        expect(inOpenings.has('anodizado-natural')).toBe(true);
        expect(inDesign.has('anodizado-natural-lijado')).toBe(false);
        for (const { site, finishSlugs } of catalog.products) {
            for (const slug of finishSlugs) expect(colorsOf(site)).toContain(slug);
        }
    });

    it('has everything that the old site published', () => {
        const drafts = catalog.products.filter(({ isPublished }) => !isPublished);

        expect(catalog.products).toHaveLength(116);
        expect(drafts.map(({ slug }) => slug).toSorted()).toEqual([
            'barandaminiposte',
            'sillonsimplealuminiosoft'
        ]);
        expect(catalog.categories).toHaveLength(25);
        expect(catalog.finishes.filter(({ values }) => values.kind === 'structure')).toHaveLength(
            16
        );
        expect(content.projects).toHaveLength(62);
        expect(content.news.every(({ publishedAt }) => publishedAt !== null)).toBe(true);
        expect(content.services).toHaveLength(5);
        expect(content.branches.map(({ locality }) => locality)).toContain(
            'Concepción del Uruguay'
        );
        expect(content.partners).toHaveLength(36);
        expect(content.partners[35]?.values).toMatchObject({
            name: 'Bourlot',
            websiteUrl: 'https://www.bourlot.com.ar/'
        });
    });

    it('gives each post an address of its own', () => {
        const slugs = content.news.map(({ slug }) => slug);

        expect(new Set(slugs).size).toBe(slugs.length);
        expect(slugs).toContain('sillones-de-exterior-100-aluminio-directo-de-fabrica');
        expect(toPostSlug({ title: '✨🏢' })).toBe('publicacion');
        expect(toPostSlug({ title: 'palabra '.repeat(20) }).length).toBeLessThanOrEqual(80);
    });

    it('does not merge repeated products nor make up combinations or prices', () => {
        const net = catalog.products.filter(
            ({ slug }) => slug === 'sillones-interior-exterior-cubica'
        );
        const double = catalog.products.find(({ slug }) => slug === 'sillondoble');

        expect(net.map(({ site }) => site).toSorted()).toEqual(['design', 'institutional']);
        expect(net[0]?.finishSlugs).toEqual(['anodizado-natural', 'tela-stucco']);
        // Its photos suggest colors, but nobody published them as an offer.
        expect(double?.finishSlugs).toEqual([]);
        expect(JSON.stringify(catalog)).not.toContain('price');
    });

    it('puts the most specific category first', () => {
        const window = catalog.products.find(({ slug }) => slug === 'ventana-corrediza');

        expect(window?.categorySlugs).toEqual(['ventanas', 'aberturas']);
        expect(catalog.categories.find(({ values }) => values.slug === 'ventanas')).toMatchObject({
            values: { name: 'Ventanas' },
            parentSlug: 'aberturas'
        });
    });
});

describe('readOpening', () => {
    it('reads how a door or window opens from its name, and nothing else', () => {
        const read = (title: string, slug: string) => readOpening({ title, categories: [slug] });

        expect(read('Ventana Corrediza', 'ventanas')).toBe('Corrediza');
        expect(read('Puerta Balcón', 'puertas')).toBeNull();
        expect(read('Línea 7100 - Puerta Rebatir', 'mamparas')).toBeNull();
    });
});

describe('choices of a door or window', () => {
    const find = (slug: string) => catalog.products.find((product) => product.slug === slug);

    it('reads its lines from the features that name them', () => {
        expect(find('ventana-corrediza')?.lineSlugs).toEqual(['gamma', 'monaco', 'mediterranea']);
        // This one is published only in two, and one of them has no performance.
        expect(find('puerta-plegadiza')?.lineSlugs).toEqual(['gamma', 'herrero']);
        expect(find('puerta-plegadiza')?.finishSlugs).toHaveLength(16);
        expect(find('puerta-plegadiza')?.isCombination).toBe(false);
    });

    it('offers the three with a performance when nothing names them', () => {
        const product = { categories: ['ventanas'], features: [], options: [] };

        expect(readOpeningLines(product)).toEqual(['gamma', 'monaco', 'mediterranea']);
        expect(readOpeningLines({ ...product, categories: ['mamparas'] })).toEqual([]);
    });

    it('leaves the other products as they were published', () => {
        const others = catalog.products.filter(
            ({ categorySlugs }) =>
                !['aberturas', 'puertas', 'ventanas'].some((slug) => categorySlugs.includes(slug))
        );

        expect(others.every(({ lineSlugs }) => lineSlugs.length <= 1)).toBe(true);
        expect(others.every(({ finishSlugs }) => finishSlugs.length <= 2)).toBe(true);
    });
});
