import {
    buildPagePath,
    type ProductPublicResponse,
    productPublicListResponseSchema
} from '@repo/schemas';
import { readSite } from './api.ts';
import { loadProduct } from './product.ts';

/** Enough for a line of furniture: each combination is asked for to know its colors. */
const MAX_PRODUCTS = 24;

type Finish = ProductPublicResponse['finishes'][number]['finish'];

interface Pair {
    readonly structure: Finish;
    readonly fabric: Finish;
}

export interface Combinations {
    readonly current: Pair;
    readonly structures: readonly Finish[];
    readonly fabrics: readonly Finish[];
    /** Page of each published combination, by the ids of its structure and its fabric. */
    readonly pages: Readonly<Record<string, string>>;
}

/** Key of a combination in `pages`. */
export const pairKey = ({ structure, fabric }: Pair): string => `${structure.id} ${fabric.id}`;

/** Structure and fabric of a product that is made in a single combination. */
function readPair({ finishes }: Pick<ProductPublicResponse, 'finishes'>): Pair | null {
    const [structure, ...otherStructures] = finishes.filter(
        ({ finish }) => finish.kind === 'structure'
    );
    const [fabric, ...otherFabrics] = finishes.filter(({ finish }) => finish.kind === 'fabric');
    if (!structure || !fabric || otherStructures.length + otherFabrics.length > 0) return null;
    return { structure: structure.finish, fabric: fabric.finish };
}

/**
 * Gathers the products of a page that are the same piece in another structure or fabric: the ones
 * of its line and category that also come in a single combination. They are still different
 * products, each one with its page.
 */
export function joinCombinations({
    products
}: {
    /** The one of the page goes first. */
    readonly products: readonly Pick<ProductPublicResponse, 'slug' | 'finishes'>[];
}): Combinations | null {
    const pairs = products.flatMap((product) => {
        const pair = readPair(product);
        return pair === null ? [] : [{ ...pair, slug: product.slug }];
    });
    const [current] = pairs;
    if (!current || current.slug !== products[0]?.slug || pairs.length < 2) return null;
    const pages: Record<string, string> = {};
    for (const pair of pairs) {
        pages[pairKey(pair)] ??= buildPagePath({ kind: 'product', slug: pair.slug });
    }
    const unique = (finishes: readonly Finish[]) =>
        [...new Map(finishes.map((finish) => [finish.id, finish])).values()].sort((one, other) =>
            one.name.localeCompare(other.name, 'es')
        );
    return {
        current,
        structures: unique(pairs.map(({ structure }) => structure)),
        fabrics: unique(pairs.map(({ fabric }) => fabric)),
        pages
    };
}

/** Other combinations of a product, or `null` if it has none. */
export async function loadCombinations({
    product,
    categorySlug
}: {
    readonly product: ProductPublicResponse;
    readonly categorySlug: string | undefined;
}): Promise<Combinations | null> {
    const [line, ...others] = product.lines;
    if (!line || others.length > 0 || !categorySlug || readPair(product) === null) return null;
    const list = await readSite({
        path: `/products?category=${categorySlug}&line=${line.slug}&pageSize=${MAX_PRODUCTS}`,
        schema: productPublicListResponseSchema
    });
    const answers = await Promise.all(
        (list?.items ?? [])
            .filter(({ id }) => id !== product.id)
            .map(({ slug }) => loadProduct({ slug }))
    );
    return joinCombinations({
        products: [
            product,
            ...answers.flatMap((answer) => (answer.status === 'ok' ? [answer.data] : []))
        ]
    });
}
