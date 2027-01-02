import type { LineInsert } from '@repo/schemas';
import type { NormalizedProduct } from '../schemas.ts';
import { isOpening } from './openings.ts';
import { toSlug } from './text.ts';

/**
 * Lines of the doors and windows. The old site has no list of them: it names them in the features
 * of each product, as «Línea Alta Prestación: Línea Mediterránea».
 */
export const OPENING_LINES = [
    { name: 'Gamma', slug: 'gamma', tier: 'low', position: 0 },
    { name: 'Mónaco', slug: 'monaco', tier: 'medium', position: 1 },
    { name: 'Mediterránea', slug: 'mediterranea', tier: 'high', position: 2 },
    { name: 'Herrero', slug: 'herrero', tier: null, position: 3 }
] as const satisfies readonly LineInsert[];

const WITH_TIER = OPENING_LINES.filter(({ tier }) => tier !== null).map(({ slug }) => slug);

type Product = Pick<NormalizedProduct, 'categories' | 'features' | 'options'>;

/**
 * Lines in which a door or window is made: the ones that its features name or, when they name none,
 * the three with a performance. That last part, as the colors, only fills a test load: the client
 * has to confirm it (see `docs/36-textos-para-validar.md`).
 */
export function readOpeningLines({ categories, features, options }: Product): readonly string[] {
    if (!isOpening({ categories })) return [];
    const texts = [
        ...features.map(({ title, text }) => ({ title, text })),
        ...options.map(({ name, values }) => ({ title: name, text: values.join(' ') }))
    ]
        .filter(({ title }) => toSlug({ text: title ?? '' }).startsWith('linea'))
        .map(({ text }) => toSlug({ text }));
    const named = OPENING_LINES.map(({ slug }) => slug).filter((slug) =>
        texts.some((text) => text.split('-').includes(slug))
    );
    return named.length > 0 ? named : WITH_TIER;
}
