import { describe, expect, it } from 'vitest';
import { normalizeProduct } from '../src/normalize.ts';
import { parseProductPage } from '../src/parse-product.ts';
import { ORIGIN } from '../src/urls.ts';
import { buildVariantRows } from '../src/variants.ts';
import { FETCHED_AT, flightPage, productPage, TECHNICAL_TABLE } from './fixtures/pages.ts';

const url = `${ORIGIN}/catalogo-de-aluminio-y-pvc/box.html`;
const read = (page: Parameters<typeof productPage>[0], pageUrl = url) =>
    parseProductPage({ url: pageUrl, html: productPage(page), fetchedAt: FETCHED_AT });
const normalize = (page: Parameters<typeof productPage>[0], pageUrl = url) =>
    normalizeProduct({ product: read(page, pageUrl), slugsInOtherCatalog: new Set() });

describe('parseProductPage', () => {
    it('resolves a multibyte description stored in another row', () => {
        const product = read({ slug: 'box' });

        expect(product.descriptionText).toBe('Puerta añeja de aluminio');
        expect(product.images[0]?.url).toBe(`${ORIGIN}/media/a.png`);
    });

    it('fails on a page without product data', () => {
        const html = flightPage({ stream: '1:["$","div"]\n' });

        expect(() => parseProductPage({ url, html, fetchedAt: FETCHED_AT })).toThrow(
            'no product payload'
        );
    });
});

describe('normalizeProduct', () => {
    it('keeps technical table rows separate and models without inventing codes', () => {
        const product = normalize({ slug: 'box', attributes: TECHNICAL_TABLE });

        expect(product.specifications.map(({ name, measure }) => [name, measure.values])).toEqual([
            ['Ancho Interior', [600, 700]],
            ['Ancho Exterior', [660, 760]]
        ]);
        expect(product.models[0]).toMatchObject({
            code: '4000-A',
            measures: [
                { label: 'Ancho', kind: 'range', min: 1000, max: 1600 },
                { label: 'Altura', kind: 'set', values: [1600, 2000] }
            ]
        });
        expect(product.models[1]?.code).toBeNull();
        expect(product.issues).toContain('model_without_code');
    });

    it('reads prefixed codes and flags models with identical text', () => {
        const entry = (name: string) => ({ name, attributes: [{ value: 'Altura: 1900 mm' }] });
        const product = normalize({
            slug: 'box',
            attributes: [
                {
                    categoryId: '1',
                    categoryName: 'Modelos',
                    attributesByName: [
                        entry('Modelo 6000-G — Puerta + Paño'),
                        entry('Modelo 6000-H — Puerta + Paño'),
                        entry('Modelo 5200A – Puerta')
                    ]
                }
            ]
        });

        expect(product.models.map(({ code }) => code)).toEqual(['6000-G', '6000-H', '5200A']);
        expect(product.issues).toContain('repeated_model_text');
    });

    it('leaves an absent price as null', () => {
        const institutional = normalize({ slug: 'box' });
        const design = normalize({ slug: 'net' }, `${ORIGIN}/aluplast-design/catalogo/net.html`);

        expect(institutional.priceRaw).toBeNull();
        expect(institutional.issues).not.toContain('missing_price');
        expect(design.priceRaw).toBeNull();
        expect(design.issues).toContain('missing_price');
    });

    it('flags drafts and foreign canonicals', () => {
        const product = normalize({ slug: 'box', state: 'Borrador', canonical: `${ORIGIN}/otra` });

        expect(product.issues).toEqual(
            expect.arrayContaining(['legacy_state_not_published', 'canonical_mismatch'])
        );
    });
});

describe('buildVariantRows', () => {
    it('splits a published combination without guessing the piece', () => {
        const product = read(
            { slug: 'net', name: 'NET: Anodizado Natural + Tela Black' },
            `${ORIGIN}/aluplast-design/catalogo/net.html`
        );

        const rows = buildVariantRows({ products: [product] });

        expect(rows).toMatchObject([
            {
                line: 'NET',
                structureRaw: 'Anodizado Natural',
                fabricRaw: 'Tela Black',
                piece: null,
                priceRaw: null
            }
        ]);
    });
});
