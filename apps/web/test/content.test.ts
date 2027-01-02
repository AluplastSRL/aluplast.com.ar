import { projectPublicListResponseSchema } from '@repo/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    fullAddress,
    loadList,
    mapHref,
    pageHref,
    readPage,
    summaryOf
} from '../src/lib/content.ts';

describe('pages of a list', () => {
    const load = ({ search, total }: { readonly search: string; readonly total: number }) => {
        const response = { status: 200, headers: new Headers() };
        const body = { items: [], total, page: 1, pageSize: 12 };
        const request = vi.fn(async (_: URL) => Response.json(body));
        vi.stubGlobal('fetch', request);
        const url = new URL(`http://localhost/proyectos/${search}`);
        const result = loadList({
            url,
            path: '/projects',
            pageSize: 12,
            schema: projectPublicListResponseSchema,
            response
        });
        return { result, response, request };
    };
    beforeEach(() => {
        vi.stubEnv('API_URL', 'http://localhost:4324');
        vi.stubEnv('DESIGN_URL', 'http://localhost:4322');
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.unstubAllEnvs();
    });

    it('reads the page of the address and ignores what is not one', () => {
        const read = (search: string) => readPage({ params: new URLSearchParams(search) });

        expect(['page=3', '', 'page=0', 'page=-1', 'page=1.5', 'page=99999'].map(read)).toEqual([
            3, 1, 1, 1, 1, 1
        ]);
        expect(pageHref({ path: '/proyectos/', page: 1 })).toBe('/proyectos/');
        expect(pageHref({ path: '/proyectos/', page: 2 })).toBe('/proyectos/?page=2');
    });

    it('goes to the first page from one after the last', async () => {
        const { result, request } = load({ search: '?page=9', total: 13 });

        expect(await result).toEqual({ redirectTo: '/proyectos/' });
        expect(String(request.mock.calls[0]?.[0])).toContain('/projects?page=9&pageSize=12');
    });

    it('shows an empty list, and says so when the API fails', async () => {
        expect(await load({ search: '', total: 0 }).result).toMatchObject({ page: 1, pages: 1 });

        const failed = load({ search: '', total: Number.NaN });

        expect(await failed.result).toMatchObject({ list: null });
        expect(failed.response.status).toBe(503);
    });
});

describe('texts and maps', () => {
    it('does not repeat the title of a post in its text', () => {
        const post = (title: string, summary: string | null) => summaryOf({ title, summary });

        expect(post('Obra nueva', 'Obra nueva\nCon PVC.')).toBe('Con PVC.');
        expect(post('Obra nueva en…', 'Obra nueva en… Colón')).toBe('Colón');
        expect(post('Obra nue', 'Obra nueva con PVC.')).toBe('Obra nueva con PVC.');
        expect(post('Obra nueva', 'Obra nueva')).toBeNull();
        expect(post('Otra', 'Con PVC.')).toBe('Con PVC.');
        expect(post('Otra', null)).toBeNull();
    });

    it('adds the town to an address that does not say it', () => {
        const town = { locality: 'Colón', province: 'Entre Ríos' };

        expect(fullAddress({ ...town, address: 'Calle 1' })).toBe('Calle 1, Colón, Entre Ríos');
        expect(fullAddress({ ...town, address: 'Calle 1, colón' })).toBe('Calle 1, colón');
        expect(fullAddress({ ...town, address: null })).toBe('Colón, Entre Ríos');
    });

    it('finds the map of a branch with what is known', () => {
        const nothing = { mapsUrl: null, latitude: null, longitude: null, address: null };

        expect(mapHref(nothing)).toBeNull();
        expect(mapHref({ ...nothing, address: 'Calle 1, Colón' })).toMatch(
            /query=Calle%201%2C%20Col%C3%B3n$/
        );
        expect(mapHref({ ...nothing, address: 'x', latitude: 0, longitude: -58.1 })).toMatch(
            /query=0%2C-58\.1$/
        );
        expect(mapHref({ ...nothing, mapsUrl: 'https://maps.example/a' })).toBe(
            'https://maps.example/a'
        );
    });
});
