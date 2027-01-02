import {
    attributeDefinitions,
    attributeOptions,
    categories,
    categoryAttributes,
    type Database,
    finishes,
    lines,
    productAttributeValues,
    productFinishes,
    productLines,
    productPublications,
    products,
    publicationCategories
} from '@repo/db';
import {
    type AttributeFilters,
    type Facet,
    FINISH_KIND_LABELS,
    FINISH_KINDS,
    type FinishKind,
    type ProductPublicListQuery,
    type ProductPublicListResponse,
    type Site,
    slugSchema
} from '@repo/schemas';
import { and, asc, count, desc, eq, exists, inArray, isNull, or, type SQL, sql } from 'drizzle-orm';
import { invalidField } from '../../core/errors.ts';
import { containsText, pageWindow } from '../../core/query.ts';
import {
    buildCards,
    cardColumns,
    isCategoryVisible,
    isLineVisible,
    isProductVisible,
    parentCategories
} from './product-cards.ts';

interface Scope {
    readonly db: Database;
    readonly apiUrl: string;
    readonly site: Site;
}

const ORDER = {
    position: [asc(productPublications.position), asc(products.name)],
    name: [asc(products.name)],
    '-name': [desc(products.name)],
    newest: [desc(productPublications.publishedAt), asc(products.name)]
} as const;

/** Text of an attribute value, equal in filters and facets. */
const attributeText = sql<string>`coalesce(${attributeOptions.slug}, ${productAttributeValues.booleanValue}::text, ${productAttributeValues.numberValue}::text)`;

/** Visible category of the filter, with its children. `null` if it does not exist. */
async function findCategory({ db, site, slug }: Omit<Scope, 'apiUrl'> & { readonly slug: string }) {
    const [category] = await db
        .select({ id: categories.id, parentId: categories.parentId })
        .from(categories)
        .leftJoin(parentCategories, eq(parentCategories.id, categories.parentId))
        .where(and(eq(categories.site, site), eq(categories.slug, slug), isCategoryVisible));
    if (category === undefined) return null;
    const children = await db
        .select({ id: categories.id })
        .from(categories)
        .where(
            and(
                eq(categories.parentId, category.id),
                eq(categories.status, 'published'),
                isNull(categories.deletedAt)
            )
        );
    return { ...category, ids: [category.id, ...children.map((child) => child.id)] };
}

/** Filterable attributes: the ones of the category, of its parent or, without one, all. */
async function findFilters({
    db,
    category
}: {
    readonly db: Database;
    readonly category: { readonly id: string; readonly parentId: string | null } | null;
}) {
    const columns = {
        id: attributeDefinitions.id,
        key: attributeDefinitions.key,
        name: attributeDefinitions.name
    };
    for (const categoryId of [category?.id, category?.parentId]) {
        if (!categoryId) continue;
        const own = await db
            .select(columns)
            .from(categoryAttributes)
            .innerJoin(
                attributeDefinitions,
                eq(attributeDefinitions.id, categoryAttributes.attributeId)
            )
            .where(
                and(
                    eq(categoryAttributes.categoryId, categoryId),
                    eq(attributeDefinitions.isFilterable, true)
                )
            )
            .orderBy(asc(categoryAttributes.position));
        if (own.length > 0) return own;
    }
    return db
        .select(columns)
        .from(attributeDefinitions)
        .where(eq(attributeDefinitions.isFilterable, true))
        .orderBy(asc(attributeDefinitions.position), asc(attributeDefinitions.name));
}

/** One condition per filter, so each facet can ignore its own. */
function buildConditions({
    db,
    query,
    categoryIds,
    attributes
}: {
    readonly db: Database;
    readonly query: ProductPublicListQuery;
    readonly categoryIds: readonly string[] | undefined;
    readonly attributes: readonly { readonly id: string; readonly values: readonly string[] }[];
}): ReadonlyMap<string, SQL | undefined> {
    const conditions = new Map<string, SQL | undefined>();
    conditions.set(
        'q',
        containsText({ columns: [products.name, products.description], text: query.q })
    );
    if (query.featured !== undefined) {
        conditions.set('featured', eq(productPublications.isFeatured, true));
    }
    if (categoryIds !== undefined) {
        const inCategory = db
            .select({ id: publicationCategories.categoryId })
            .from(publicationCategories)
            .where(
                and(
                    eq(publicationCategories.publicationId, productPublications.id),
                    inArray(publicationCategories.categoryId, [...categoryIds])
                )
            );
        conditions.set('category', exists(inCategory));
    }
    if (query.line !== undefined) {
        const inLine = db
            .select({ id: productLines.id })
            .from(productLines)
            .innerJoin(lines, eq(lines.id, productLines.lineId))
            .where(
                and(
                    eq(productLines.productId, products.id),
                    inArray(lines.slug, query.line),
                    eq(lines.status, 'published'),
                    isNull(lines.deletedAt)
                )
            );
        conditions.set('line', exists(inLine));
    }
    for (const key of ['finish', ...FINISH_KINDS] as const) {
        const asked = query[key];
        if (asked === undefined) continue;
        const withFinish = db
            .select({ id: productFinishes.id })
            .from(productFinishes)
            .innerJoin(finishes, eq(finishes.id, productFinishes.finishId))
            .leftJoin(productLines, eq(productLines.id, productFinishes.productLineId))
            .leftJoin(lines, eq(lines.id, productLines.lineId))
            .where(
                and(
                    eq(productFinishes.productId, products.id),
                    inArray(finishes.slug, [asked].flat()),
                    key === 'finish' ? undefined : eq(finishes.kind, key),
                    eq(finishes.status, 'published'),
                    isNull(finishes.deletedAt),
                    or(isNull(productFinishes.productLineId), isLineVisible)
                )
            );
        conditions.set(key, exists(withFinish));
    }
    for (const { id, values } of attributes) {
        const withValue = db
            .select({ id: productAttributeValues.id })
            .from(productAttributeValues)
            .leftJoin(attributeOptions, eq(attributeOptions.id, productAttributeValues.optionId))
            .where(
                and(
                    eq(productAttributeValues.productId, products.id),
                    eq(productAttributeValues.attributeId, id),
                    inArray(attributeText, [...values])
                )
            );
        conditions.set(id, exists(withValue));
    }
    return conditions;
}

/** Searches the published products of a site, with the available filters. */
export async function searchProducts({
    db,
    apiUrl,
    site,
    query,
    filters
}: Scope & {
    readonly query: ProductPublicListQuery;
    readonly filters: AttributeFilters;
}): Promise<ProductPublicListResponse> {
    const { page, pageSize } = query;
    const category =
        query.category === undefined
            ? null
            : await findCategory({ db, site, slug: query.category });
    if (query.category !== undefined && category === null) {
        return { items: [], total: 0, page, pageSize, facets: [] };
    }
    const available = await findFilters({ db, category });
    const attributes = Object.entries(filters).map(([key, values]) => {
        const definition = available.find((item) => item.key === key);
        if (definition === undefined) {
            throw invalidField({ path: `attr.${key}`, message: 'Is not a filter of this list' });
        }
        return { id: definition.id, values };
    });
    const conditions = buildConditions({ db, query, categoryIds: category?.ids, attributes });
    const visible = isProductVisible({ site });
    const without = (key: string) =>
        and(visible, ...[...conditions].filter(([name]) => name !== key).map(([, sql]) => sql));

    const { limit, offset } = pageWindow(query);
    const [sources, [total], facets] = await Promise.all([
        db
            .select(cardColumns)
            .from(productPublications)
            .innerJoin(products, eq(products.id, productPublications.productId))
            .where(and(visible, ...conditions.values()))
            .orderBy(...ORDER[query.sort], asc(products.id))
            .limit(limit)
            .offset(offset),
        db
            .select({ value: count() })
            .from(productPublications)
            .innerJoin(products, eq(products.id, productPublications.productId))
            .where(and(visible, ...conditions.values())),
        buildFacets({ db, available, without })
    ]);
    return {
        items: await buildCards({ db, apiUrl, sources }),
        total: total?.value ?? 0,
        page,
        pageSize,
        facets
    };
}

/** Products of a value of a facet. */
const productIds = sql<readonly string[]>`json_agg(distinct ${products.id}::text)`;

/** Facet with the number of products of each value and of all of them together. */
const toFacet = ({
    key,
    name,
    rows
}: {
    readonly key: string;
    readonly name: string;
    readonly rows: readonly {
        readonly value: string;
        readonly name: string;
        readonly ids: readonly string[];
    }[];
}): Facet => ({
    key,
    name,
    total: new Set(rows.flatMap(({ ids }) => ids)).size,
    values: rows.map(({ ids, ...value }) => ({ ...value, count: ids.length }))
});

/** Products that offer each finish of a kind. One of a hidden line does not count. */
const countFinishes = ({
    db,
    kind,
    where
}: {
    readonly db: Database;
    readonly kind: FinishKind;
    readonly where: SQL | undefined;
}) =>
    db
        .select({
            value: finishes.slug,
            name: finishes.name,
            ids: productIds
        })
        .from(productPublications)
        .innerJoin(products, eq(products.id, productPublications.productId))
        .innerJoin(productFinishes, eq(productFinishes.productId, products.id))
        .innerJoin(finishes, eq(finishes.id, productFinishes.finishId))
        .leftJoin(productLines, eq(productLines.id, productFinishes.productLineId))
        .leftJoin(lines, eq(lines.id, productLines.lineId))
        .where(
            and(
                where,
                eq(finishes.kind, kind),
                eq(finishes.status, 'published'),
                isNull(finishes.deletedAt),
                or(isNull(productFinishes.productLineId), isLineVisible)
            )
        )
        .groupBy(finishes.id)
        .orderBy(asc(finishes.position), asc(finishes.name));

/** Counts the products of each value, applying every filter except its own. */
async function buildFacets({
    db,
    available,
    without
}: {
    readonly db: Database;
    readonly available: readonly {
        readonly id: string;
        readonly key: string;
        readonly name: string;
    }[];
    readonly without: (key: string) => SQL | undefined;
}): Promise<Facet[]> {
    const [lineRows, finishRows, ...attributeRows] = await Promise.all([
        db
            .select({ value: lines.slug, name: lines.name, ids: productIds })
            .from(productPublications)
            .innerJoin(products, eq(products.id, productPublications.productId))
            .innerJoin(productLines, eq(productLines.productId, products.id))
            .innerJoin(lines, eq(lines.id, productLines.lineId))
            .where(and(without('line'), eq(lines.status, 'published'), isNull(lines.deletedAt)))
            .groupBy(lines.id)
            .orderBy(asc(lines.position), asc(lines.name)),
        Promise.all(FINISH_KINDS.map((kind) => countFinishes({ db, kind, where: without(kind) }))),
        ...available.map(({ id }) =>
            db
                .select({ value: attributeText, name: attributeOptions.name, ids: productIds })
                .from(productPublications)
                .innerJoin(products, eq(products.id, productPublications.productId))
                .innerJoin(
                    productAttributeValues,
                    and(
                        eq(productAttributeValues.productId, products.id),
                        eq(productAttributeValues.attributeId, id)
                    )
                )
                .leftJoin(
                    attributeOptions,
                    eq(attributeOptions.id, productAttributeValues.optionId)
                )
                .where(without(id))
                .groupBy(
                    attributeOptions.id,
                    productAttributeValues.booleanValue,
                    productAttributeValues.numberValue
                )
                .orderBy(
                    asc(attributeOptions.position),
                    asc(attributeOptions.name),
                    asc(productAttributeValues.numberValue),
                    desc(productAttributeValues.booleanValue)
                )
        )
    ]);
    const booleanNames: Readonly<Record<string, string>> = { true: 'Sí', false: 'No' };
    const facets = [
        toFacet({ key: 'line', name: 'Línea', rows: lineRows }),
        ...FINISH_KINDS.map((kind, index) =>
            toFacet({ key: kind, name: FINISH_KIND_LABELS[kind], rows: finishRows[index] ?? [] })
        ),
        ...available.map(({ key, name }, index) =>
            toFacet({
                key: `attr.${key}`,
                name,
                rows: (attributeRows[index] ?? [])
                    // A decimal number has no valid form in the address.
                    .filter((row) => slugSchema.safeParse(row.value).success)
                    .map((row) => ({
                        ...row,
                        name: row.name ?? booleanNames[row.value] ?? row.value
                    }))
            })
        )
    ];
    return facets.filter(({ values }) => values.length > 0);
}
