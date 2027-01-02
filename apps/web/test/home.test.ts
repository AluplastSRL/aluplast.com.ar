import type { MediaPublic, ProjectPublicResponse } from '@repo/schemas';
import { describe, expect, it } from 'vitest';
import { phoneHref, streetOf, whatsappHref } from '../src/lib/contact.ts';
import { selectCategories, selectProjects } from '../src/lib/home-selection.ts';
import { type SectionOfPage, toneAfter } from '../src/lib/section-edges.ts';
import { distanceTo, logoPlaceOf, wrapIndex } from '../src/scripts/carousel-position.ts';
import { category, file } from './support.ts';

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

describe('toneAfter', () => {
    it('skips the sections without content, and ends in the background of the page', () => {
        const sections: SectionOfPage<string>[] = [
            { name: 'design', tone: 'dark', isShown: true },
            { name: 'projects', tone: 'canvas', isShown: false },
            { name: 'reviews', tone: 'surface', isShown: true },
            { name: 'record', tone: 'dark', isShown: true }
        ];

        expect(toneAfter({ sections, name: 'design' })).toBe('surface');
        expect(toneAfter({ sections, name: 'reviews' })).toBe('dark');
        expect(toneAfter({ sections, name: 'record' })).toBe('canvas');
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

    it('hides the logos that cross the row, so the jump is never seen', () => {
        for (const total of [9, 10, 36, 37]) {
            const placesWith = (active: number) =>
                Array.from({ length: total }, (_, index) => {
                    const distance = distanceTo({ index, active, total });
                    return { distance, place: logoPlaceOf({ distance, total }) };
                });
            const before = placesWith(0);
            const after = placesWith(1);

            expect(before.map(({ place }) => place).slice(0, 3)).toEqual(['active', 'near', 'far']);
            for (const [index, { distance, place }] of before.entries()) {
                const next = after[index];
                if (next === undefined || Math.abs(next.distance - distance) === 1) continue;
                expect([place, next.place]).toEqual(['hidden', 'hidden']);
            }
        }
    });
});
