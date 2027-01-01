import type { CategoryPublicResponse, MediaPublic, ProjectPublicResponse } from '@repo/schemas';
import { describe, expect, it } from 'vitest';
import { phoneHref, streetOf, whatsappHref } from '../src/lib/contact.ts';
import { selectCategories, selectProjects } from '../src/lib/home-selection.ts';
import { partnerStrips } from '../src/lib/partner-strips.ts';
import { distanceTo, wrapIndex } from '../src/scripts/carousel-position.ts';

const category = (values: Partial<CategoryPublicResponse>): CategoryPublicResponse => ({
    id: 'id',
    parentId: null,
    name: 'Categoría de ejemplo',
    slug: 'categoria-ejemplo',
    description: null,
    cover: null,
    isFeatured: false,
    productCount: 1,
    seoTitle: null,
    seoDescription: null,
    ...values
});

const file = (kind: MediaPublic['kind']): MediaPublic => ({
    id: kind,
    kind,
    provider: 'local',
    url: 'http://localhost/file',
    width: null,
    height: null,
    altText: null
});

const project = (id: string, media: MediaPublic[]): ProjectPublicResponse => ({
    id,
    title: id,
    slug: id,
    description: null,
    location: null,
    year: null,
    isFeatured: false,
    media,
    seoTitle: null,
    seoDescription: null
});

describe('selectCategories', () => {
    it('shows every top category with products while few are featured', () => {
        const categories = [
            category({ id: 'a', isFeatured: true }),
            category({ id: 'b' }),
            category({ id: 'child', parentId: 'a', isFeatured: true }),
            category({ id: 'empty', productCount: 0 })
        ];

        expect(selectCategories({ categories }).map(({ id }) => id)).toEqual(['a', 'b']);
    });

    it('shows only the featured ones when there are enough', () => {
        const featured = ['a', 'b', 'c'].map((id) => category({ id, isFeatured: true }));

        const selected = selectCategories({ categories: [category({ id: 'd' }), ...featured] });

        expect(selected).toEqual(featured);
    });
});

describe('selectProjects', () => {
    it('puts the featured ones first, once, and leaves out those without a picture', () => {
        const [a, b] = [project('a', [file('image')]), project('b', [file('image')])];
        const video = project('video', [file('video')]);

        const selected = selectProjects({ featured: [b], latest: [a, b, video, project('c', [])] });

        expect(selected.map(({ id }) => id)).toEqual(['b', 'a']);
    });

    it('stops at nine', () => {
        const latest = Array.from({ length: 12 }, (_, index) =>
            project(String(index), [file('image')])
        );

        expect(selectProjects({ featured: [], latest })).toHaveLength(9);
    });
});

describe('partnerStrips', () => {
    const partners = (length: number) =>
        Array.from({ length }, (_, index) => ({
            id: String(index),
            name: null,
            websiteUrl: null,
            logo: file('image')
        }));

    it('keeps a few logos still, without repeating them', () => {
        const few = partners(15);

        expect(partnerStrips({ partners: few })).toEqual({ isMoving: false, strips: [few] });
    });

    it('repeats the logos until each strip fills a wide screen', () => {
        for (const length of [16, 17, 36, 60]) {
            const { isMoving, strips } = partnerStrips({ partners: partners(length) });

            expect(isMoving).toBe(true);
            expect(strips).toHaveLength(2);
            expect(Math.min(...strips.map((strip) => strip.length))).toBeGreaterThanOrEqual(24);
            expect(new Set(strips.flat().map(({ id }) => id)).size).toBe(length);
        }
    });
});

describe('contact', () => {
    it('writes phones without the trunk zero', () => {
        expect(phoneHref({ phone: '+54 9 03446 48-0213' })).toBe('tel:+5493446480213');
        expect(phoneHref({ phone: '03446480213' })).toBe('tel:03446480213');
        expect(whatsappHref({ phone: '+54 9 3446 63-5566' })).toBe('https://wa.me/5493446635566');
    });

    it('leaves the street of an address', () => {
        const address = 'Gral. Paz 114, E3280 Colón, Entre Ríos';

        expect(streetOf({ address })).toBe('Gral. Paz 114');
        expect(streetOf({ address: 'Villa Elisa, Entre Ríos' })).toBe('Villa Elisa, Entre Ríos');
        expect(streetOf({ address: null })).toBeNull();
    });
});

describe('carousel', () => {
    it('starts again at both ends', () => {
        expect(wrapIndex({ index: -1, total: 4 })).toBe(3);
        expect(wrapIndex({ index: 4, total: 4 })).toBe(0);
    });

    it('places each card by the shortest way', () => {
        const places = [0, 1, 2, 3, 4].map((index) => distanceTo({ index, active: 0, total: 5 }));

        expect(places).toEqual([0, 1, 2, -2, -1]);
    });
});
