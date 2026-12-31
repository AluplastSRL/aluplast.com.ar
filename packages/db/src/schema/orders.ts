import type { OrderEventData, OrderItemConfiguration, OrderItemSnapshot } from '@repo/schemas';
import { sql } from 'drizzle-orm';
import {
    boolean,
    check,
    index,
    integer,
    jsonb,
    pgSequence,
    pgTable,
    text,
    unique,
    uuid
} from 'drizzle-orm/pg-core';
import { users } from './access.ts';
import { products } from './catalog.ts';
import {
    createdAt,
    minorAmount,
    position,
    primaryId,
    timestamps,
    utcTimestamp
} from './columns.ts';
import {
    currencyEnum,
    customerTypeEnum,
    orderEventTypeEnum,
    orderOutcomeEnum,
    orderStatusEnum,
    siteEnum
} from './enums.ts';
import { productModels, productVariants } from './product-parts.ts';

/** Number of the public reference. Gaps are normal after a failed attempt. */
export const orderReferenceSequence = pgSequence('order_reference_seq');

/** Quote orders. They contain personal data: never write a row to a log. */
export const orders = pgTable(
    'orders',
    {
        id: primaryId(),
        reference: text().notNull().unique(),
        site: siteEnum().notNull(),
        status: orderStatusEnum().notNull().default('new'),
        outcome: orderOutcomeEnum(),
        assigneeId: uuid().references(() => users.id),
        customerName: text().notNull(),
        customerEmail: text().notNull(),
        customerPhone: text().notNull(),
        customerLocality: text().notNull(),
        customerType: customerTypeEnum().notNull(),
        companyName: text(),
        taxId: text(),
        projectAddress: text(),
        message: text(),
        idempotencyKey: uuid().notNull().unique(),
        payloadHash: text().notNull(),
        takenAt: utcTimestamp(),
        closedAt: utcTimestamp(),
        ...timestamps()
    },
    (table) => [
        index().on(table.status, table.createdAt),
        index().on(table.assigneeId),
        index().on(table.createdAt),
        check(
            'orders_consistent_status',
            sql`case ${table.status}
                when 'new' then ${table.assigneeId} is null and ${table.outcome} is null
                    and ${table.closedAt} is null
                when 'in_progress' then ${table.assigneeId} is not null and ${table.outcome} is null
                    and ${table.closedAt} is null
                else ${table.assigneeId} is not null and ${table.outcome} is not null
                    and ${table.closedAt} is not null
            end`
        )
    ]
);

/** Requested products with their immutable copy. Purging a product keeps the copy. */
export const orderItems = pgTable(
    'order_items',
    {
        id: primaryId(),
        orderId: uuid()
            .notNull()
            .references(() => orders.id, { onDelete: 'cascade' }),
        productId: uuid().references(() => products.id, { onDelete: 'set null' }),
        modelId: uuid().references(() => productModels.id, { onDelete: 'set null' }),
        variantId: uuid().references(() => productVariants.id, { onDelete: 'set null' }),
        quantity: integer().notNull(),
        configuration: jsonb().$type<OrderItemConfiguration>().notNull(),
        snapshot: jsonb().$type<OrderItemSnapshot>().notNull(),
        isSpecial: boolean().notNull(),
        unitPriceAmount: minorAmount(),
        currency: currencyEnum(),
        notes: text(),
        position: position()
    },
    (table) => [
        unique().on(table.orderId, table.position),
        index().on(table.productId),
        index().on(table.modelId),
        index().on(table.variantId),
        check('order_items_positive_quantity', sql`${table.quantity} > 0`),
        check(
            'order_items_complete_price',
            sql`(${table.unitPriceAmount} is null) = (${table.currency} is null)`
        )
    ]
);

/** Follow-up history. Rows are only inserted. */
export const orderEvents = pgTable(
    'order_events',
    {
        id: primaryId(),
        orderId: uuid()
            .notNull()
            .references(() => orders.id, { onDelete: 'cascade' }),
        type: orderEventTypeEnum().notNull(),
        actorId: uuid().references(() => users.id),
        note: text(),
        data: jsonb().$type<OrderEventData>(),
        createdAt: createdAt()
    },
    (table) => [index().on(table.orderId, table.createdAt)]
);
