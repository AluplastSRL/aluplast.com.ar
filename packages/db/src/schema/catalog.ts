import type { Feature, SpecificationGroup } from '@repo/schemas';
import { sql } from 'drizzle-orm';
import {
    type AnyPgColumn,
    boolean,
    check,
    foreignKey,
    index,
    jsonb,
    pgTable,
    primaryKey,
    text,
    unique,
    uuid
} from 'drizzle-orm/pg-core';
import { position, primaryId, timestamps, trashTimestamps, utcTimestamp } from './columns.ts';
import {
    attributeTypeEnum,
    finishKindEnum,
    lineTierEnum,
    publicationStatusEnum,
    siteEnum
} from './enums.ts';
import { mediaAssets } from './media.ts';

/** Where something shared by the catalog applies. Both sites, unless somebody says otherwise. */
const sites = () => siteEnum().array().notNull().default(['institutional', 'design']);

/** Categories of each site. A parent always belongs to the same site. */
export const categories = pgTable(
    'categories',
    {
        id: primaryId(),
        site: siteEnum().notNull(),
        parentId: uuid(),
        name: text().notNull(),
        slug: text().notNull(),
        description: text(),
        coverMediaId: uuid().references(() => mediaAssets.id),
        isFeatured: boolean().notNull().default(false),
        position: position(),
        status: publicationStatusEnum().notNull().default('draft'),
        seoTitle: text(),
        seoDescription: text(),
        ...trashTimestamps()
    },
    (table) => [
        unique().on(table.site, table.slug),
        unique('categories_id_site_unique').on(table.id, table.site),
        foreignKey({
            name: 'categories_parent_same_site_fk',
            columns: [table.parentId, table.site],
            foreignColumns: [table.id as AnyPgColumn, table.site as AnyPgColumn]
        }),
        index().on(table.parentId),
        check('categories_not_own_parent', sql`${table.parentId} <> ${table.id}`)
    ]
);

export const lines = pgTable(
    'lines',
    {
        id: primaryId(),
        name: text().notNull(),
        slug: text().notNull().unique(),
        tier: lineTierEnum(),
        sites: sites(),
        description: text(),
        coverMediaId: uuid().references(() => mediaAssets.id),
        position: position(),
        status: publicationStatusEnum().notNull().default('draft'),
        ...trashTimestamps()
    },
    (table) => [check('lines_some_site', sql`cardinality(${table.sites}) > 0`)]
);

export const finishes = pgTable(
    'finishes',
    {
        id: primaryId(),
        kind: finishKindEnum().notNull(),
        sites: sites(),
        name: text().notNull(),
        slug: text().notNull(),
        series: text(),
        details: jsonb().$type<string[]>().notNull().default([]),
        colorHex: text(),
        swatchMediaId: uuid().references(() => mediaAssets.id),
        position: position(),
        status: publicationStatusEnum().notNull().default('draft'),
        ...trashTimestamps()
    },
    (table) => [
        // A fabric and a structure can have the same name.
        unique().on(table.kind, table.slug),
        unique('finishes_id_kind_unique').on(table.id, table.kind),
        check('finishes_some_site', sql`cardinality(${table.sites}) > 0`)
    ]
);

export const attributeDefinitions = pgTable('attribute_definitions', {
    id: primaryId(),
    key: text().notNull().unique(),
    name: text().notNull(),
    type: attributeTypeEnum().notNull(),
    unit: text(),
    isFilterable: boolean().notNull().default(false),
    position: position(),
    ...timestamps()
});

export const attributeOptions = pgTable(
    'attribute_options',
    {
        id: primaryId(),
        attributeId: uuid()
            .notNull()
            .references(() => attributeDefinitions.id, { onDelete: 'cascade' }),
        name: text().notNull(),
        slug: text().notNull(),
        position: position()
    },
    (table) => [
        unique().on(table.attributeId, table.slug),
        unique('attribute_options_id_attribute_unique').on(table.id, table.attributeId)
    ]
);

/** Filters offered by each category. */
export const categoryAttributes = pgTable(
    'category_attributes',
    {
        categoryId: uuid()
            .notNull()
            .references(() => categories.id, { onDelete: 'cascade' }),
        attributeId: uuid()
            .notNull()
            .references(() => attributeDefinitions.id, { onDelete: 'cascade' }),
        position: position()
    },
    (table) => [primaryKey({ columns: [table.categoryId, table.attributeId] })]
);

/** Products, stored once for both sites. */
export const products = pgTable(
    'products',
    {
        id: primaryId(),
        name: text().notNull(),
        description: text(),
        features: jsonb().$type<Feature[]>().notNull().default([]),
        specifications: jsonb().$type<SpecificationGroup[]>().notNull().default([]),
        requiresMeasures: boolean().notNull().default(false),
        showsPrice: boolean().notNull().default(false),
        ...trashTimestamps()
    },
    (table) => [index().on(table.name)]
);

/** Presence of a product in one site. */
export const productPublications = pgTable(
    'product_publications',
    {
        id: primaryId(),
        productId: uuid()
            .notNull()
            .references(() => products.id, { onDelete: 'cascade' }),
        site: siteEnum().notNull(),
        slug: text().notNull(),
        status: publicationStatusEnum().notNull().default('draft'),
        isFeatured: boolean().notNull().default(false),
        position: position(),
        seoTitle: text(),
        seoDescription: text(),
        legacyUrl: text(),
        publishedAt: utcTimestamp(),
        ...timestamps()
    },
    (table) => [
        unique().on(table.site, table.slug),
        unique().on(table.productId, table.site),
        unique('product_publications_id_site_unique').on(table.id, table.site),
        index().on(table.site, table.status, table.position)
    ]
);

/** Categories of a publication. The shared `site` column keeps both in the same site. */
export const publicationCategories = pgTable(
    'publication_categories',
    {
        publicationId: uuid().notNull(),
        categoryId: uuid().notNull(),
        site: siteEnum().notNull(),
        position: position()
    },
    (table) => [
        primaryKey({ columns: [table.publicationId, table.categoryId] }),
        foreignKey({
            name: 'publication_categories_publication_fk',
            columns: [table.publicationId, table.site],
            foreignColumns: [productPublications.id, productPublications.site]
        }).onDelete('cascade'),
        foreignKey({
            name: 'publication_categories_category_fk',
            columns: [table.categoryId, table.site],
            foreignColumns: [categories.id, categories.site]
        }),
        index().on(table.categoryId)
    ]
);
