import * as schemas from '@repo/schemas';
import { getTableColumns, type InferSelectModel, type Table } from 'drizzle-orm';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { z } from 'zod';
import * as tables from '../src/index.ts';

type Same<TLeft, TRight> = [TLeft, TRight] extends [TRight, TLeft] ? true : false;

/** Fails to compile when a row and its schema stop having the same type. */
function pair<TTable extends Table, TSchema extends z.ZodObject>(
    table: TTable,
    schema: TSchema,
    _sameType: Same<InferSelectModel<TTable>, z.infer<TSchema>>
) {
    return { table, schema };
}

const pairs = {
    mediaAssets: pair(tables.mediaAssets, schemas.mediaAssetSchema, true),
    categories: pair(tables.categories, schemas.categorySchema, true),
    lines: pair(tables.lines, schemas.lineSchema, true),
    finishes: pair(tables.finishes, schemas.finishSchema, true),
    attributes: pair(tables.attributeDefinitions, schemas.attributeDefinitionSchema, true),
    attributeOptions: pair(tables.attributeOptions, schemas.attributeOptionSchema, true),
    products: pair(tables.products, schemas.productSchema, true),
    publications: pair(tables.productPublications, schemas.productPublicationSchema, true),
    publicationCategories: pair(
        tables.publicationCategories,
        schemas.publicationCategorySchema,
        true
    ),
    productLines: pair(tables.productLines, schemas.productLineSchema, true),
    productModels: pair(tables.productModels, schemas.productModelSchema, true),
    productVariants: pair(tables.productVariants, schemas.productVariantSchema, true),
    variantFinishes: pair(tables.variantFinishes, schemas.variantFinishSchema, true),
    productFinishes: pair(tables.productFinishes, schemas.productFinishSchema, true),
    attributeValues: pair(tables.productAttributeValues, schemas.productAttributeValueSchema, true),
    productMedia: pair(tables.productMedia, schemas.productMediaSchema, true),
    productRelations: pair(tables.productRelations, schemas.productRelationSchema, true),
    projects: pair(tables.projects, schemas.projectSchema, true),
    newsItems: pair(tables.newsItems, schemas.newsItemSchema, true),
    services: pair(tables.services, schemas.serviceSchema, true),
    branches: pair(tables.branches, schemas.branchSchema, true),
    partners: pair(tables.partners, schemas.partnerSchema, true),
    faqs: pair(tables.faqs, schemas.faqSchema, true),
    reviews: pair(tables.reviews, schemas.reviewSchema, true),
    siteContents: pair(tables.siteContents, schemas.siteContentSchema, true),
    redirects: pair(tables.redirects, schemas.redirectSchema, true),
    orders: pair(tables.orders, schemas.orderSchema, true),
    orderItems: pair(tables.orderItems, schemas.orderItemSchema, true),
    orderEvents: pair(tables.orderEvents, schemas.orderEventSchema, true),
    inquiries: pair(tables.inquiries, schemas.inquirySchema, true),
    auditEvents: pair(tables.auditEvents, schemas.auditEventSchema, true),
    emailOutbox: pair(tables.emailOutbox, schemas.emailOutboxSchema, true)
};

describe('tables and schemas', () => {
    it.each(Object.entries(pairs))('%s has the fields of its schema', (_name, entry) => {
        const columns = getTableColumns(entry.table as Table);
        const shape: Record<string, z.core.$ZodType> = entry.schema.shape;

        expect(Object.keys(columns).sort()).toEqual(Object.keys(shape).sort());
        for (const [name, column] of Object.entries(columns)) {
            const nullable = (shape[name] as z.ZodType).safeParse(null).success;
            expect({ name, nullable: !column.notNull }).toEqual({ name, nullable });
        }
    });

    it('uses the roles of the permission matrix', () => {
        type Role = InferSelectModel<typeof tables.users>['role'];
        expectTypeOf<Role>().toEqualTypeOf<schemas.UserRole>();
    });
});
