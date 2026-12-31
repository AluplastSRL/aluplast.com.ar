import { index, integer, pgTable, text, unique } from 'drizzle-orm/pg-core';
import { primaryId, trashTimestamps } from './columns.ts';
import { mediaKindEnum, mediaProviderEnum, mediaStatusEnum } from './enums.ts';

/** Files. Content references them with `no action`, so a file in use cannot be purged. */
export const mediaAssets = pgTable(
    'media_assets',
    {
        id: primaryId(),
        kind: mediaKindEnum().notNull(),
        status: mediaStatusEnum().notNull().default('pending'),
        provider: mediaProviderEnum().notNull(),
        storageKey: text().notNull(),
        originalName: text().notNull(),
        mimeType: text(),
        byteSize: integer(),
        width: integer(),
        height: integer(),
        altText: text(),
        ...trashTimestamps()
    },
    (table) => [unique().on(table.provider, table.storageKey), index().on(table.kind)]
);
