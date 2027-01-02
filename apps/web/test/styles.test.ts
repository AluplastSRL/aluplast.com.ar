import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const files = globSync('src/**/*.{astro,css}').filter((file) => !file.endsWith('theme.css'));

/** What only `theme.css` may define. */
const HAND_WRITTEN = {
    // The content of a class can be a state, such as `aria-[current]`, but not a size.
    'a size between brackets': /(?<!aria|data)-\[[^\]'"]+\]/g,
    'a color': /#[\da-f]{3,8}\b(?=['";\s)])|\brgba?\(/gi,
    'a fluid size': /\bclamp\(/g,
    'a duration': /(?<=(?:transition|animation)[^;{}]*\s)[\d.]+m?s\b/g,
    'a level over the rest': /\bz-\d+\b|z-index: \d{2,}/g
} as const;

describe('styles', () => {
    it.each(Object.entries(HAND_WRITTEN))('has no component with %s', (_name, pattern) => {
        const found = files.flatMap((file) =>
            (readFileSync(file, 'utf8').match(pattern) ?? []).map((value) => `${file}: ${value}`)
        );

        expect(found).toEqual([]);
    });
});
