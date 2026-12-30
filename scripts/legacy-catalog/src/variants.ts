import { designLines } from './normalize.ts';
import { cleanText } from './parse-product.ts';
import type { RawProduct } from './schemas.ts';

/** Columns of `variants.csv`. */
export const VARIANT_COLUMNS = [
    'evidence',
    'confirmation',
    'line',
    'piece',
    'structureRaw',
    'fabricRaw',
    'priceRaw',
    'mediaCount',
    'mediaUrls',
    'sourceUrl',
    'issues'
] as const;

/** Row of the Design variant matrix. */
export type VariantRow = Record<(typeof VARIANT_COLUMNS)[number], string | number | null>;

const FILENAME_FINISH = /\(((?:gris|negro|blanco|bronce|anod)[^)]*)\)/i;

const pieceOf = ({ name }: RawProduct): string | null => {
    const match = /^(mesa ratona|sill[oó]n simple|sill[oó]n doble)/i.exec(name.trim());
    return match?.[1] ?? null;
};

const fromTitle = (product: RawProduct): VariantRow | null => {
    const match = /^(NET|SOFT)\s*[:-]\s*([^+]+?)(?:\s*\+\s*(.+))?$/.exec(
        cleanText({ value: product.name })
    );
    if (match === null) {
        return null;
    }
    const fabric = match[3] ?? null;
    return {
        evidence: 'published_listing',
        confirmation: 'published_unreviewed',
        line: match[1] ?? null,
        piece: null,
        structureRaw: match[2] ?? null,
        fabricRaw: fabric,
        priceRaw: null,
        mediaCount: product.images.length,
        mediaUrls: product.images.map(({ url }) => url).join(' '),
        sourceUrl: product.sourceUrl,
        issues: [
            'piece_not_stated',
            ...(fabric === null ? ['fabric_not_stated'] : []),
            'missing_price'
        ].join(' ')
    };
};

const fromFilenames = (product: RawProduct): VariantRow[] => {
    const byFinish = new Map<string, string[]>();
    for (const { originalName, url } of product.images) {
        const finish = FILENAME_FINISH.exec(originalName ?? '')?.[1]?.replaceAll('-', ' ');
        if (finish !== undefined) {
            byFinish.set(finish, [...(byFinish.get(finish) ?? []), url]);
        }
    }
    const lines = designLines({ product });
    return [...byFinish].map(([structureRaw, urls]) => ({
        evidence: 'image_filename',
        confirmation: 'candidate',
        line: lines.length === 1 ? (lines[0] ?? null) : null,
        piece: pieceOf(product),
        structureRaw,
        fabricRaw: null,
        priceRaw: null,
        mediaCount: urls.length,
        mediaUrls: urls.join(' '),
        sourceUrl: product.sourceUrl,
        issues: 'inferred_from_filename fabric_not_stated missing_price'
    }));
};

/** Lists published combinations and filename hints. It never crosses options. */
export const buildVariantRows = (input: {
    readonly products: readonly RawProduct[];
}): VariantRow[] =>
    input.products
        .filter(({ catalog }) => catalog === 'design')
        .flatMap((product) => {
            const published = fromTitle(product);
            return published === null ? fromFilenames(product) : [published];
        });
