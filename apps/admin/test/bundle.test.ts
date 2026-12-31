import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SOURCE = join(import.meta.dirname, '../src');
const ROUTES = join(SOURCE, 'routes');
const IMPORT = /(?:import|export) (?!type)([^;'"]*?) from '(\.[^']*)';/g;

/** Own files that a source brings, with the names it takes from each one. */
const readImports = (source: string) =>
    [...source.matchAll(IMPORT)].map(([, names = '', path = '']) => ({ names, path }));

/** A route loads its page later only if it takes nothing else from the same file. */
const isOnlyPage = (names: string): boolean => /^\{\s*(?:\w+Page,?\s*)+\}$/.test(names);

describe('the first file of the panel', () => {
    const routes = readdirSync(ROUTES, { recursive: true, encoding: 'utf8' })
        .filter((file) => file.endsWith('.tsx'))
        .map((file) => join(ROUTES, file));

    // The router needs the filters of every route when it starts. If they are in the file of
    // a page, the whole page travels in the first download.
    it('does not carry the pages: routes take only the page from a component file', () => {
        const extras = routes.flatMap((file) =>
            readImports(readFileSync(file, 'utf8'))
                .filter(({ path }) => path.includes('/features/') && path.endsWith('.tsx'))
                .filter(({ names }) => !isOnlyPage(names))
                .map(({ path }) => `${relative(SOURCE, file)}: ${path}`)
        );

        expect(isOnlyPage('{ APage, aSchema }')).toBe(false);
        expect(isOnlyPage('{\n    APage,\n    BPage\n}')).toBe(true);
        expect(extras).toEqual([]);
    });

    it('does not reach a component through the files with the filters', () => {
        const parents = new Map<string, string>();
        const visit = (file: string): void => {
            for (const { path } of readImports(readFileSync(file, 'utf8'))) {
                const target = join(dirname(file), path);
                const isPageOfRoute = file.startsWith(ROUTES) && path.endsWith('.tsx');
                if (isPageOfRoute || parents.has(target) || !existsSync(target)) continue;
                parents.set(target, relative(SOURCE, file));
                visit(target);
            }
        };
        for (const route of routes) visit(route);

        const components = [...parents].filter(([file]) => file.endsWith('.tsx'));
        expect(parents.size).toBeGreaterThan(10);
        expect(components).toEqual([]);
    });
});
