import { boolean, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { userRoleEnum } from './enums.ts';

/*
 * Tables owned by Better Auth. Property names follow its model and dates are `Date`
 * objects, because the library reads and writes them directly.
 */

const instant = () => timestamp({ withTimezone: true, precision: 3 });
const dates = () => ({
    createdAt: instant().notNull().defaultNow(),
    updatedAt: instant()
        .notNull()
        .defaultNow()
        .$onUpdate(() => new Date())
});

/** Panel users. The API disables them and never deletes them, to keep the history. */
export const users = pgTable('users', {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    email: text().notNull().unique(),
    emailVerified: boolean().notNull().default(false),
    image: text(),
    role: userRoleEnum().notNull().default('user'),
    /** Set while the user cannot sign in. */
    disabledAt: instant(),
    ...dates()
});

export const sessions = pgTable(
    'sessions',
    {
        id: uuid().primaryKey().defaultRandom(),
        userId: uuid()
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        token: text().notNull().unique(),
        expiresAt: instant().notNull(),
        ipAddress: text(),
        userAgent: text(),
        ...dates()
    },
    (table) => [index().on(table.userId)]
);

/** Credentials. The password is stored hashed by Better Auth. */
export const accounts = pgTable(
    'accounts',
    {
        id: uuid().primaryKey().defaultRandom(),
        accountId: text().notNull(),
        providerId: text().notNull(),
        userId: uuid()
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        accessToken: text(),
        refreshToken: text(),
        idToken: text(),
        accessTokenExpiresAt: instant(),
        refreshTokenExpiresAt: instant(),
        scope: text(),
        password: text(),
        ...dates()
    },
    (table) => [index().on(table.userId)]
);

/** Single-use tokens of invitations and password recovery. */
export const verifications = pgTable(
    'verifications',
    {
        id: uuid().primaryKey().defaultRandom(),
        identifier: text().notNull(),
        value: text().notNull(),
        expiresAt: instant().notNull(),
        ...dates()
    },
    (table) => [index().on(table.identifier)]
);
