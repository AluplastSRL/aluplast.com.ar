import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SOURCE = join(import.meta.dirname, '../src');

/** Lines of the components of some folders that match a pattern. */
function findLines({
    folders,
    pattern
}: {
    readonly folders: readonly string[];
    readonly pattern: RegExp;
}): string[] {
    return folders.flatMap((folder) =>
        readdirSync(join(SOURCE, folder), { recursive: true, encoding: 'utf8' })
            .filter((file) => /\.tsx?$/.test(file))
            .flatMap((file) =>
                readFileSync(join(SOURCE, folder, file), 'utf8')
                    .split('\n')
                    .filter((line) => pattern.test(line))
                    .map((line) => `${folder}/${file}: ${line.trim()}`)
            )
    );
}

describe('styles', () => {
    it('are never written in a page: pages combine shared components', () => {
        const pattern = /\bclassName\b|\bstyle=/;

        expect(findLines({ folders: ['routes', 'features'], pattern })).toEqual([]);
    });

    it('of the components use the names of theme.css', () => {
        const theme = readFileSync(join(SOURCE, 'theme.css'), 'utf8');
        const names = [
            ...theme.matchAll(/--(color|text|font-weight|font|radius|shadow)-([a-z-]+):/g)
        ]
            .map(([, , name]) => name)
            .join('|');
        const prefix =
            '(?:bg|fill|stroke|outline|ring|from|via|divide|accent|caret|decoration|placeholder|text|font|shadow|border(?:-[trblxyse])?|rounded(?:-(?:[trblse]|tl|tr|bl|br))?)';
        const structure =
            '[trblxy](?:-\\d)?|\\d|left|right|center|none|transparent|current|collapse|dashed|offset-\\d';
        const unknown = new RegExp(
            `(?<![\\w-])${prefix}-(?!(?:${names}|${structure})(?![\\w-]))[\\w[#(]`
        );
        const bare = /["'` :](?:rounded|shadow)["'` ]/;
        const loose = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(|\bstyle=/i;
        const pattern = new RegExp([unknown, bare, loose].map((one) => one.source).join('|'));

        for (const wrong of ['"bg-brand"', '"text-[13px]"', '"font-normal"', '"rounded"']) {
            expect(wrong).toMatch(pattern);
        }
        expect('"border-l-red-500"').toMatch(pattern);
        expect('"bg-primary-soft text-center border-b"').not.toMatch(pattern);
        expect(findLines({ folders: ['components'], pattern })).toEqual([]);
    });
});
