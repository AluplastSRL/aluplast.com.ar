import type { ProductCard } from '@repo/schemas';

/**
 * Words under the name of a product: its category where there are several, or else its lines. The
 * lines are left out when the name already starts with them.
 */
export function cardNote({
    product,
    showsCategory
}: {
    readonly product: Pick<ProductCard, 'name' | 'categories' | 'lines'>;
    readonly showsCategory: boolean;
}): string | null {
    if (showsCategory) return product.categories[0]?.name ?? null;
    const name = product.name.toLowerCase();
    const lines = product.lines.filter((line) => !name.startsWith(line.name.toLowerCase()));
    return lines.length === 0 ? null : lines.map((line) => line.name).join(', ');
}
