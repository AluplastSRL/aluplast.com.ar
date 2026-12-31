import type { AuditChanges, AuditEntity } from '@repo/schemas';
import { sql } from 'drizzle-orm';
import { index, integer, jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { users } from './access.ts';
import { createdAt, primaryId, timestamps, utcTimestamp } from './columns.ts';
import { auditActionEnum, emailKindEnum, emailStatusEnum } from './enums.ts';

/** Who did what and when. Rows are only inserted. */
export const auditEvents = pgTable(
    'audit_events',
    {
        id: primaryId(),
        actorId: uuid().references(() => users.id),
        action: auditActionEnum().notNull(),
        entity: text().$type<AuditEntity>().notNull(),
        entityId: text(),
        changes: jsonb().$type<AuditChanges>(),
        createdAt: createdAt()
    },
    (table) => [
        index().on(table.entity, table.entityId, table.createdAt),
        index().on(table.actorId, table.createdAt),
        index().on(table.createdAt)
    ]
);

/** Emails to send, saved in the same transaction as their cause. */
export const emailOutbox = pgTable(
    'email_outbox',
    {
        id: primaryId(),
        kind: emailKindEnum().notNull(),
        recipient: text().notNull(),
        payload: jsonb().$type<Record<string, string>>().notNull(),
        dedupeKey: text().notNull().unique(),
        status: emailStatusEnum().notNull().default('pending'),
        attempts: integer().notNull().default(0),
        lastError: text(),
        nextAttemptAt: utcTimestamp().notNull().default(sql`now()`),
        sentAt: utcTimestamp(),
        ...timestamps()
    },
    (table) => [index().on(table.status, table.nextAttemptAt)]
);
