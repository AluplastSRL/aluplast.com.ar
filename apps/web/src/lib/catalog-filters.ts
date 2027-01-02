import type { Facet } from '@repo/schemas';
import type { CatalogQuery } from './catalog-query.ts';

/** Value of a filter as the visitor sees it. */
export interface FilterOption {
    readonly value: string;
    readonly name: string;
    readonly count: number;
    readonly isChosen: boolean;
}

/** Filter of the bar. */
export interface CatalogFilter {
    readonly key: string;
    readonly name: string;
    readonly chosen: number;
    readonly options: readonly FilterOption[];
}

/** Whether choosing a value leaves a shorter list that says something. */
function dividesTheList({
    facet,
    sections
}: {
    readonly facet: Facet;
    readonly sections: readonly string[];
}): boolean {
    const { values, total } = facet;
    const names = new Set(sections.map((name) => name.toLowerCase()));
    return (
        values.length > 1 &&
        // One product in each value: it is the same list, written in another way.
        values.some(({ count }) => count > 1) &&
        // Every value has the same products.
        values.some(({ count }) => count < total) &&
        // The sections of the category already do it.
        !values.every(({ name }) => names.has(name.toLowerCase()))
    );
}

/**
 * Filters worth showing in a category. They are decided with its whole list (`all`), so they do
 * not come and go while the visitor filters; the numbers are the ones of the list on screen.
 */
export function usefulFilters({
    facets,
    all,
    query,
    sections
}: {
    readonly facets: readonly Facet[];
    readonly all: readonly Facet[];
    readonly query: CatalogQuery;
    /** Names of the sections inside the category. */
    readonly sections: readonly string[];
}): CatalogFilter[] {
    return all.flatMap((facet) => {
        const chosen = query.filters[facet.key] ?? [];
        if (chosen.length === 0 && !dividesTheList({ facet, sections })) return [];
        const current = facets.find(({ key }) => key === facet.key)?.values ?? [];
        const options = facet.values
            .map(({ value, name }) => ({
                value,
                name,
                count: current.find((item) => item.value === value)?.count ?? 0,
                isChosen: chosen.includes(value)
            }))
            .filter(({ count, isChosen }) => count > 0 || isChosen);
        if (options.length === 0) return [];
        return [
            {
                key: facet.key,
                name: facet.name,
                chosen: options.filter(({ isChosen }) => isChosen).length,
                options
            }
        ];
    });
}
