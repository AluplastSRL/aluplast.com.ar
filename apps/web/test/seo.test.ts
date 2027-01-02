import type { BranchPublicResponse } from '@repo/schemas';
import { describe, expect, it } from 'vitest';
import { canonicalUrl, findRedirect, isFiltered } from '../src/lib/addresses.ts';
import { selectFaqs } from '../src/lib/faqs.ts';
import { branchMeta, categoryMeta, pageTitle } from '../src/lib/page-meta.ts';
import { buildSitemap } from '../src/lib/sitemap.ts';
import { branchData, companyData, faqData, serialize } from '../src/lib/structured-data.ts';
import { category } from './support.ts';

const webUrl = 'https://www.example.com';
const at = (path: string) => new URL(path, 'http://localhost:4321');
const branch: BranchPublicResponse = {
    id: 'id',
    kind: 'showroom',
    name: 'Showroom Colón',
    slug: 'showroom-colon',
    description: null,
    address: 'Calle 1',
    locality: 'Colón',
    province: 'Entre Ríos',
    phone: null,
    whatsapp: null,
    email: null,
    openingHours: null,
    latitude: null,
    longitude: null,
    mapsUrl: null,
    cover: null,
    seoTitle: null,
    seoDescription: null
};

describe('addresses', () => {
    it('keeps only the page number in the public address', () => {
        const canonical = (page: number) => canonicalUrl({ path: '/proyectos/', page, webUrl });

        expect(canonical(2)).toBe(`${webUrl}/proyectos/?page=2`);
        expect(canonical(1)).toBe(`${webUrl}/proyectos/`);
    });

    it('knows when a list is filtered', () => {
        expect(isFiltered({ url: at('/catalogo/?attr.tipo=a') })).toBe(true);
        expect(isFiltered({ url: at('/catalogo/?q=puerta') })).toBe(true);
        expect(isFiltered({ url: at('/catalogo/muebles/?fabric=negra') })).toBe(true);
        expect(isFiltered({ url: at('/catalogo/?sort=name') })).toBe(true);
        expect(isFiltered({ url: at('/catalogo/?page=2&utm_source=x') })).toBe(false);
    });

    it('finds the new address of a page, with its parameters', () => {
        const redirects = [
            { fromPath: '/índice.html', toPath: '/catalogo/' },
            { fromPath: '/vieja/', toPath: '/año/' }
        ];
        const find = (path: string) => findRedirect({ url: at(path), redirects });

        expect(find('/%C3%ADndice.html?utm_source=x')).toBe('/catalogo/?utm_source=x');
        expect(find('/vieja/')).toBe('/a%C3%B1o/');
        expect(find('/otra/')).toBeNull();
        expect(find('/%E0%A4%A/')).toBeNull();
    });

    it('never leads to the same page nor to another site', () => {
        const find = (fromPath: string, toPath: string) =>
            findRedirect({ url: at(fromPath), redirects: [{ fromPath, toPath }] });

        expect(find('/año/', '/a%C3%B1o/')).toBeNull();
        expect(find('/vieja/', '/%2Fotro.example/')).toBeNull();
        expect(find('/vieja/', '//otro.example/')).not.toContain('otro.example');
    });
});

describe('page metadata', () => {
    it('adds the detail only if there is room', () => {
        expect(pageTitle({ name: 'Puerta', detail: 'Aberturas' })).toBe(
            'Puerta | Aberturas | Aluplast'
        );
        expect(pageTitle({ name: 'x'.repeat(50), detail: 'Aberturas' })).not.toContain('Aberturas');
        expect(pageTitle({ name: 'Noticias', page: 2 })).toBe('Noticias, página 2 | Aluplast');
    });

    it('describes a category without texts by what it has', () => {
        const parent = category({ id: 'a', name: 'Aberturas', productCount: 13 });
        const categories = [parent, category({ id: 'b', parentId: 'a', name: 'Ventanas' })];

        expect(categoryMeta({ category: parent, categories, page: 1 }).description).toMatch(
            /^Aberturas de Aluplast: 13 productos en Ventanas\./
        );
    });

    it('prefers what was written in the panel', () => {
        const written = { ...branch, seoTitle: 'Título', seoDescription: 'Texto' };

        expect(branchMeta({ branch: written })).toEqual({
            title: 'Título | Aluplast',
            description: 'Texto'
        });
        expect(branchMeta({ branch }).description).toContain('Calle 1, Colón, Entre Ríos.');
    });
});

describe('structured data', () => {
    it('says only what is known', () => {
        const text = serialize(branchData({ branch, webUrl }));

        expect(text).toContain('"streetAddress":"Calle 1"');
        expect(text).not.toMatch(/null|telephone|geo|hasMap/);
    });

    it('joins the company with its branches', () => {
        const data = companyData({
            site: { contents: {}, branches: [branch] },
            webUrl,
            logoUrl: `${webUrl}/logo.png`
        });

        expect(serialize(data)).toContain(branchData({ branch, webUrl })['@id']);
    });

    it('cannot close the element that holds it', () => {
        const faqs = [{ id: '1', question: '</script>', answer: '**Sí**', topic: null }];
        const text = serialize(faqData({ faqs }));

        expect(text).not.toContain('<');
        expect(JSON.parse(text).mainEntity[0]).toMatchObject({
            name: '</script>',
            acceptedAnswer: { text: 'Sí' }
        });
    });
});

describe('selectFaqs', () => {
    it('puts each question in its category or in the home', () => {
        const doors = category({ id: 'a', name: 'Puertas' });
        const faq = (id: string, topic: string | null) => ({ id, question: '', answer: '', topic });
        const faqs = [faq('1', ' puertas'), faq('2', null), faq('3', 'Envíos')];
        const idsOf = (selected: typeof doors | null) =>
            selectFaqs({ faqs, categories: [doors], category: selected }).map(({ id }) => id);

        expect(idsOf(doors)).toEqual(['1']);
        expect(idsOf(null)).toEqual(['2', '3']);
    });
});

describe('buildSitemap', () => {
    it('has the fixed pages and the published ones, without the order', () => {
        const updatedAt = '2026-12-31T16:54:56.610Z';
        const xml = buildSitemap({ items: [{ kind: 'product', slug: 'a', updatedAt }], webUrl });

        expect(xml).toContain(`<loc>${webUrl}/</loc>`);
        expect(xml).toContain(`<loc>${webUrl}/productos/a/</loc><lastmod>${updatedAt}</lastmod>`);
        expect(xml).not.toContain('/pedido/');
    });
});
