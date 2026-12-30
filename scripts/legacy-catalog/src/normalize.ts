import { parseLabelledMeasures, parseMeasure } from './measures.ts';
import { cleanText } from './parse-product.ts';
import { type NormalizedProduct, normalizedProductSchema, type RawProduct } from './schemas.ts';

const MEASURE_NAME = /^(ancho|alto|altura)\b/i;
const MODEL_GROUP = /^modelos/i;
const OPTION_GROUP = /^(terminaciones|opciones)/i;
const MODEL_CODE = /^(?:Modelo\s+)?(\d{4}-?[A-Z])\b|^Modelo\s+(\d{4})\b|\bMod\.?\s*(\d{4})\b/;

/** Design lines a product belongs to, from its title or categories. */
export const designLines = ({ product }: { readonly product: RawProduct }): string[] => {
    const fromTitle = /\b(NET|SOFT)\b/.exec(product.name)?.[1];
    if (fromTitle !== undefined) {
        return [fromTitle];
    }
    return ['net', 'soft']
        .filter((line) => product.categories.some(({ slug }) => slug === `linea-cubica-${line}`))
        .map((line) => line.toUpperCase());
};

const lineOf = (product: RawProduct): string | null => {
    const lines = designLines({ product });
    if (lines.length > 0) {
        return lines.length === 1 ? (lines[0] ?? null) : null;
    }
    const code = /^l[ií\u00ec]nea\s+(\d{4})/i.exec(product.name.normalize('NFC'))?.[1];
    return code === undefined ? null : `Línea ${code}`;
};

const modelsOf = (product: RawProduct): NormalizedProduct['models'] =>
    product.attributeGroups
        .filter(({ group }) => MODEL_GROUP.test(group))
        .flatMap(({ entries }) =>
            entries.map(({ name, values }) => {
                const code = MODEL_CODE.exec(name);
                return {
                    code: code?.[1] ?? code?.[2] ?? code?.[3] ?? null,
                    title: cleanText({ value: name }),
                    raw: values,
                    measures: values.flatMap((text) => {
                        const found = parseLabelledMeasures({ text });
                        return found.length > 0
                            ? found
                            : [parseMeasure({ label: 'texto', raw: text })];
                    })
                };
            })
        );

const hasRepeatedModelText = (product: RawProduct): boolean => {
    const names = product.attributeGroups
        .filter(({ group }) => MODEL_GROUP.test(group))
        .flatMap(({ entries }) =>
            entries.map(({ name }) =>
                name
                    .replace(MODEL_CODE, '')
                    .replace(/[\s:()—–-]+/g, ' ')
                    .trim()
            )
        )
        .filter((name) => name !== '');
    return new Set(names).size < names.length;
};

/** Builds a review candidate. Nothing is inferred: unknown values stay null. */
export const normalizeProduct = (input: {
    readonly product: RawProduct;
    readonly slugsInOtherCatalog: ReadonlySet<string>;
}): NormalizedProduct => {
    const { product, slugsInOtherCatalog } = input;
    const models = modelsOf(product);
    const isMeasureGroup = (entries: readonly { readonly name: string }[]): boolean =>
        entries.every(({ name }) => MEASURE_NAME.test(name));
    const specifications = product.attributeGroups
        .filter(({ entries }) => isMeasureGroup(entries))
        .flatMap(({ group, entries }) =>
            entries.flatMap(({ name, values }) =>
                values.map((raw) => ({ group, name, measure: parseMeasure({ label: name, raw }) }))
            )
        );
    const measures = [
        ...specifications.map(({ measure }) => measure),
        ...models.flatMap((model) => model.measures)
    ];
    const price = product.searchIndexPrice;
    const priceRaw = price === null ? null : `${price.price} ${price.currency ?? ''}`.trim();
    const checks: readonly (readonly [boolean, string])[] = [
        [product.state !== 'Publicado', 'legacy_state_not_published'],
        [product.canonicalUrl !== product.sourceUrl, 'canonical_mismatch'],
        [slugsInOtherCatalog.has(product.slug), 'slug_repeated_in_other_catalog'],
        [product.descriptionText === null, 'missing_description'],
        [product.images.length === 0, 'missing_images'],
        [product.catalog === 'design' && priceRaw === null, 'missing_price'],
        [price !== null, 'price_only_in_search_index'],
        [product.isOffer === true && priceRaw === null, 'offer_without_price'],
        [designLines({ product }).length > 1, 'multiple_lines'],
        [models.some(({ code }) => code === null), 'model_without_code'],
        [hasRepeatedModelText(product), 'repeated_model_text'],
        [measures.some(({ kind }) => kind === 'unparsed'), 'unparsed_measure']
    ];

    return normalizedProductSchema.parse({
        sourceUrl: product.sourceUrl,
        canonicalUrl: product.canonicalUrl,
        catalog: product.catalog,
        categories: product.categories.map(({ slug }) => slug),
        title: cleanText({ value: product.name }),
        line: lineOf(product),
        description: product.descriptionText,
        features: [
            ...product.attributeGroups
                .filter(
                    ({ group, entries }) =>
                        !MODEL_GROUP.test(group) &&
                        !OPTION_GROUP.test(group) &&
                        !isMeasureGroup(entries)
                )
                .flatMap(({ entries }) =>
                    entries.flatMap(({ name, values }) =>
                        values.map((text) => ({ title: cleanText({ value: name }), text }))
                    )
                ),
            ...product.featureItems.map(({ title, text }) => ({ title, text })),
            ...product.featureSpecs.map((text) => ({ title: null, text }))
        ],
        specifications,
        models,
        options: product.attributeGroups
            .filter(({ group }) => OPTION_GROUP.test(group))
            .flatMap(({ entries }) => entries),
        priceRaw,
        mediaUrls: product.images.map(({ url }) => url),
        documentUrls: product.documents.map(({ url }) => url),
        extractedAt: product.extractedAt,
        sourceHash: product.sourceHash,
        issues: checks.filter(([failed]) => failed).map(([, issue]) => issue),
        status: 'pending_review'
    });
};
