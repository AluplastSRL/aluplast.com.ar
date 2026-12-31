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
        const scale =
            /\b(?:text|rounded(?:-[a-z]+)?|shadow)-(?:xs|sm|base|md|lg|\d?xl|full)\b|\bfont-(?:medium|semibold|bold)\b/;
        const color =
            /\b(?:bg|text|border|outline|fill|stroke)-(?:white|black|[a-z]+-\d{2,3})\b|#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|\brgb\(|\bstyle=/i;
        const pattern = new RegExp(`${scale.source}|${color.source}`, 'i');

        expect(findLines({ folders: ['components'], pattern })).toEqual([]);
    });
});
