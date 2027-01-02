import type { ProductPublicResponse } from '@repo/schemas';
import { formatMeasure } from './format.ts';
import type { ModelTable } from './product-models.ts';
import { formatAttribute, TIER_NAMES } from './product-view.ts';

/** More than these would not be read at a glance. */
const MAX_FACTS = 4;
/** Categories whose products have a fixed size. */
const FIXED_SIZE = ['muebles'];

export interface ProductFact {
    readonly name: string;
    readonly value: string;
}

/** What a visitor wants to know first, and the data that does not fit there. */
export function productFacts({
    product,
    models
}: {
    readonly product: Pick<ProductPublicResponse, 'name' | 'lines' | 'attributes'> | null;
    readonly models: ModelTable;
}): { readonly facts: readonly ProductFact[]; readonly others: readonly ProductFact[] } {
    if (product === null) return { facts: [], others: [] };
    const { name, lines, attributes } = product;
    const [line, ...others] = lines;
    // Most lines are already in the name of the product, such as «Línea 5000 - Puerta».
    const isNamed = line?.name.startsWith('Línea') && name.includes(line.name);
    const performance = line?.tier ? `prestación ${TIER_NAMES[line.tier].toLowerCase()}` : null;
    const facts = [
        ...(models.widths
            ? [
                  {
                      name: 'Ancho',
                      value: formatMeasure({
                          measure: {
                              kind: 'range',
                              label: 'Ancho',
                              min: models.widths.min / 10,
                              max: models.widths.max / 10,
                              unit: 'cm'
                          }
                      })
                  }
              ]
            : []),
        ...(models.heights ? [{ name: 'Alto', value: models.heights }] : []),
        ...(models.rows.length > 1 ? [{ name: 'Modelos', value: String(models.rows.length) }] : []),
        ...(line && others.length === 0 && (!isNamed || performance)
            ? [{ name: 'Línea', value: [line.name, performance].filter(Boolean).join(', ') }]
            : []),
        ...attributes.map((attribute) => ({
            name: attribute.name,
            value: formatAttribute({ attribute })
        }))
    ];
    return { facts: facts.slice(0, MAX_FACTS), others: facts.slice(MAX_FACTS) };
}

/** Whether it makes sense to ask for the measures that the visitor needs. */
export const acceptsMeasures = ({
    requiresMeasures,
    categories
}: Pick<ProductPublicResponse, 'requiresMeasures' | 'categories'>): boolean =>
    requiresMeasures || !categories.some(({ slug }) => FIXED_SIZE.includes(slug));
