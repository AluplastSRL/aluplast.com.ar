import type { Measure } from '@repo/schemas';
import { sql } from 'drizzle-orm';
import {
    boolean,
    check,
    doublePrecision,
    foreignKey,
    index,
    jsonb,
    pgTable,
    primaryKey,
    text,
    unique,
    uuid
} from 'drizzle-orm/pg-core';
import { attributeDefinitions, attributeOptions, finishes, lines, products } from './catalog.ts';
import { minorAmount, position, primaryId, timestamps } from './columns.ts';
import {
    currencyEnum,
    finishKindEnum,
    productMediaRoleEnum,
    productRelationKindEnum,
    variantAvailabilityEnum
} from './enums.ts';
import { mediaAssets } from './media.ts';

/*
 * Parts of a product. They are deleted with it. Composite foreign keys that include
 * `productId` prevent mixing lines or variants of different products.
 */

const productId = () =>
    uuid()
        .notNull()
        .references(() => products.id, { onDelete: 'cascade' });

export const productLines = pgTable(
    'product_lines',
    {
        id: primaryId(),
        productId: productId(),
        lineId: uuid()
            .notNull()
            .references(() => lines.id),
        description: text(),
        position: position()
    },
    (table) => [
        unique().on(table.productId, table.lineId),
        unique('product_lines_id_product_unique').on(table.id, table.productId),
        index().on(table.lineId)
    ]
);

export const productModels = pgTable(
    'product_models',
    {
        id: primaryId(),
        productId: productId(),
        code: text(),
        name: text().notNull(),
        measures: jsonb().$type<Measure[]>().notNull().default([]),
        notes: text(),
        position: position()
    },
    (table) => [index().on(table.productId)]
);

/** Combinations that are really offered, with their optional price. */
export const productVariants = pgTable(
    'product_variants',
    {
        id: primaryId(),
        productId: productId(),
        productLineId: uuid(),
        name: text(),
        sku: text().unique(),
        availability: variantAvailabilityEnum().notNull(),
        priceAmount: minorAmount(),
        currency: currencyEnum(),
        taxIncluded: boolean(),
        position: position(),
        ...timestamps()
    },
    (table) => [
        unique('product_variants_id_product_unique').on(table.id, table.productId),
        foreignKey({
            name: 'product_variants_line_same_product_fk',
            columns: [table.productLineId, table.productId],
            foreignColumns: [productLines.id, productLines.productId]
        }),
        index().on(table.productId),
        check(
            'product_variants_complete_price',
            sql`(${table.priceAmount} is null) = (${table.currency} is null)`
        ),
        check('product_variants_price_not_negative', sql`${table.priceAmount} >= 0`)
    ]
);

export const variantFinishes = pgTable(
    'variant_finishes',
    {
        variantId: uuid()
            .notNull()
            .references(() => productVariants.id, { onDelete: 'cascade' }),
        finishId: uuid().notNull(),
        kind: finishKindEnum().notNull()
    },
    (table) => [
        // One finish of each kind per variant.
        primaryKey({ columns: [table.variantId, table.kind] }),
        foreignKey({
            name: 'variant_finishes_finish_kind_fk',
            columns: [table.finishId, table.kind],
            foreignColumns: [finishes.id, finishes.kind]
        }),
        index().on(table.finishId)
    ]
);

export const productFinishes = pgTable(
    'product_finishes',
    {
        id: primaryId(),
        productId: productId(),
        finishId: uuid()
            .notNull()
            .references(() => finishes.id),
        productLineId: uuid()
    },
    (table) => [
        unique().on(table.productId, table.finishId, table.productLineId).nullsNotDistinct(),
        foreignKey({
            name: 'product_finishes_line_same_product_fk',
            columns: [table.productLineId, table.productId],
            foreignColumns: [productLines.id, productLines.productId]
        }).onDelete('cascade'),
        index().on(table.finishId)
    ]
);

export const productAttributeValues = pgTable(
    'product_attribute_values',
    {
        id: primaryId(),
        productId: productId(),
        attributeId: uuid()
            .notNull()
            .references(() => attributeDefinitions.id),
        optionId: uuid(),
        booleanValue: boolean(),
        numberValue: doublePrecision()
    },
    (table) => [
        unique().on(table.productId, table.attributeId, table.optionId).nullsNotDistinct(),
        foreignKey({
            name: 'product_attribute_values_option_fk',
            columns: [table.optionId, table.attributeId],
            foreignColumns: [attributeOptions.id, attributeOptions.attributeId]
        }),
        index().on(table.attributeId, table.optionId),
        check(
            'product_attribute_values_single_value',
            sql`num_nonnulls(${table.optionId}, ${table.booleanValue}, ${table.numberValue}) = 1`
        )
    ]
);

export const productMedia = pgTable(
    'product_media',
    {
        id: primaryId(),
        productId: productId(),
        mediaId: uuid()
            .notNull()
            .references(() => mediaAssets.id),
        role: productMediaRoleEnum().notNull(),
        productLineId: uuid(),
        variantId: uuid(),
        position: position()
    },
    (table) => [
        foreignKey({
            name: 'product_media_line_same_product_fk',
            columns: [table.productLineId, table.productId],
            foreignColumns: [productLines.id, productLines.productId]
        }).onDelete('cascade'),
        foreignKey({
            name: 'product_media_variant_same_product_fk',
            columns: [table.variantId, table.productId],
            foreignColumns: [productVariants.id, productVariants.productId]
        }).onDelete('cascade'),
        index().on(table.productId, table.position),
        index().on(table.mediaId),
        check(
            'product_media_single_owner',
            sql`num_nonnulls(${table.productLineId}, ${table.variantId}) <= 1`
        )
    ]
);

export const productRelations = pgTable(
    'product_relations',
    {
        productId: productId(),
        relatedProductId: productId(),
        kind: productRelationKindEnum().notNull(),
        position: position()
    },
    (table) => [
        primaryKey({ columns: [table.productId, table.relatedProductId, table.kind] }),
        index().on(table.relatedProductId),
        check('product_relations_not_itself', sql`${table.productId} <> ${table.relatedProductId}`)
    ]
);
