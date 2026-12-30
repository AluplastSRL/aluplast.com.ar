import { z } from 'zod';
import type { Catalog } from './schemas.ts';
import { CATALOG_PATHS, ORIGIN } from './urls.ts';

const manifestSchema = z.object({ exact: z.record(z.string(), z.string()) });

interface CategoryNode {
    readonly slug: string;
    readonly childrens?: readonly CategoryNode[] | null | undefined;
}
const categorySchema: z.ZodType<CategoryNode> = z.lazy(() =>
    z.object({ slug: z.string(), childrens: z.array(categorySchema).nullish() })
);
const listSchema = z.object({
    products: z.array(
        z.object({
            slug: z.string(),
            price: z.union([z.number(), z.string()]).nullish(),
            currency: z.string().nullish()
        })
    )
});

/** Published listing of a category, or of a whole catalog when `category` is null. */
export interface Listing {
    readonly catalog: Catalog;
    readonly category: string | null;
    readonly parent: string | null;
    readonly items: readonly {
        readonly slug: string;
        readonly price: number | string | null;
        readonly currency: string | null;
    }[];
}

const CATALOG_IDS: readonly (readonly [Catalog, number])[] = [
    ['institutional', 1],
    ['design', 7]
];

/** Loads the static listing snapshots that the public site itself requests. */
export const loadListings = async (input: {
    readonly getJson: (input: { readonly url: string }) => Promise<unknown>;
}): Promise<Listing[]> => {
    const read = (path: string): Promise<unknown> =>
        input.getJson({ url: `${ORIGIN}/api-data/${path}` });
    const { exact } = manifestSchema.parse(await read('manifest.json'));
    const listings: Listing[] = [];

    for (const [catalog, id] of CATALOG_IDS) {
        const key = Object.keys(exact).find((hash) => exact[hash] === `/catalog/categories/${id}`);
        if (key === undefined) {
            throw new Error(`Category tree of catalog ${id} is missing from the manifest`);
        }
        const tree = z.array(categorySchema).parse(await read(`${key}.json`));
        const nodes: { category: string | null; parent: string | null }[] = [
            { category: null, parent: null },
            ...tree.flatMap(({ slug, childrens }) => [
                { category: slug, parent: null },
                ...(childrens ?? []).map((child) => ({ category: child.slug, parent: slug }))
            ])
        ];
        for (const { category, parent } of nodes) {
            const { products } = listSchema.parse(
                await read(`lists/${id}/${category ?? '_all'}/relevance.json`)
            );
            listings.push({
                catalog,
                category,
                parent,
                items: products.map(({ slug, price, currency }) => ({
                    slug,
                    price: price ?? null,
                    currency: currency ?? null
                }))
            });
        }
    }
    return listings;
};

/** Product count shown on a category page, or null when the page shows none. */
export const parseShownCount = ({ html }: { readonly html: string }): number | null => {
    const match = />(\d+)(?:<!-- -->)?\s*productos?\b/.exec(html);
    return match?.[1] === undefined ? null : Number(match[1]);
};

/** Nested category routes (`/parent/child`), which the site does not always link. */
export const nestedCategoryUrls = (input: { readonly listings: readonly Listing[] }): string[] =>
    input.listings.flatMap(({ catalog, category, parent }) =>
        category === null || parent === null
            ? []
            : [`${ORIGIN}${CATALOG_PATHS[catalog]}/${parent}/${category}`]
    );
