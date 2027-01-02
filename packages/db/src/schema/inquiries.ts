import { sql } from 'drizzle-orm';
import { check, index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { users } from './access.ts';
import { primaryId, timestamps, utcTimestamp } from './columns.ts';
import { inquiryStatusEnum, siteEnum } from './enums.ts';

/** Messages of the contact form. They contain personal data: never write a row to a log. */
export const inquiries = pgTable(
    'inquiries',
    {
        id: primaryId(),
        site: siteEnum().notNull(),
        status: inquiryStatusEnum().notNull().default('new'),
        name: text().notNull(),
        email: text().notNull(),
        phone: text(),
        message: text().notNull(),
        idempotencyKey: uuid().notNull().unique(),
        payloadHash: text().notNull(),
        answeredById: uuid().references(() => users.id),
        answeredAt: utcTimestamp(),
        ...timestamps()
    },
    (table) => [
        index().on(table.status, table.createdAt),
        index().on(table.createdAt),
        index().on(table.answeredById),
        check(
            'inquiries_consistent_status',
            sql`(${table.status} = 'answered') = (${table.answeredAt} is not null)
                and (${table.answeredAt} is null) = (${table.answeredById} is null)`
        )
    ]
);
