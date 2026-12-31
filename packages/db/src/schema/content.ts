import type { SiteContentKey } from '@repo/schemas';
import { sql } from 'drizzle-orm';
import {
    boolean,
    check,
    doublePrecision,
    index,
    integer,
    jsonb,
    pgTable,
    primaryKey,
    text,
    unique,
    uuid
} from 'drizzle-orm/pg-core';
import { position, primaryId, timestamps, trashTimestamps, utcTimestamp } from './columns.ts';
import {
    branchKindEnum,
    newsKindEnum,
    publicationStatusEnum,
    redirectOriginEnum,
    reviewSourceEnum,
    siteEnum,
    socialNetworkEnum
} from './enums.ts';
import { mediaAssets } from './media.ts';

const status = () => publicationStatusEnum().notNull().default('draft');
const seo = () => ({ seoTitle: text(), seoDescription: text() });
const optionalMedia = () => uuid().references(() => mediaAssets.id);

export const projects = pgTable(
    'projects',
    {
        id: primaryId(),
        site: siteEnum().notNull(),
        title: text().notNull(),
        slug: text().notNull(),
        description: text(),
        location: text(),
        year: integer(),
        isFeatured: boolean().notNull().default(false),
        legacyUrl: text(),
        publishedAt: utcTimestamp(),
        ...seo(),
        position: position(),
        status: status(),
        ...trashTimestamps()
    },
    (table) => [
        unique().on(table.site, table.slug),
        index().on(table.site, table.status, table.position)
    ]
);

export const newsItems = pgTable(
    'news_items',
    {
        id: primaryId(),
        site: siteEnum().notNull(),
        kind: newsKindEnum().notNull(),
        title: text().notNull(),
        slug: text(),
        summary: text(),
        body: text(),
        category: text(),
        socialNetwork: socialNetworkEnum(),
        externalUrl: text(),
        status: status(),
        publishedAt: utcTimestamp(),
        ...seo(),
        ...trashTimestamps()
    },
    (table) => [
        unique().on(table.site, table.slug),
        index().on(table.site, table.status, table.publishedAt),
        check(
            'news_items_fields_by_kind',
            sql`case ${table.kind}
                when 'article' then ${table.slug} is not null and ${table.body} is not null
                    and ${table.socialNetwork} is null and ${table.externalUrl} is null
                else ${table.slug} is null and ${table.body} is null
                    and ${table.socialNetwork} is not null and ${table.externalUrl} is not null
            end`
        )
    ]
);

export const projectMedia = pgTable(
    'project_media',
    {
        projectId: uuid()
            .notNull()
            .references(() => projects.id, { onDelete: 'cascade' }),
        mediaId: uuid()
            .notNull()
            .references(() => mediaAssets.id),
        position: position()
    },
    (table) => [
        primaryKey({ columns: [table.projectId, table.mediaId] }),
        index().on(table.mediaId)
    ]
);

export const newsMedia = pgTable(
    'news_media',
    {
        newsItemId: uuid()
            .notNull()
            .references(() => newsItems.id, { onDelete: 'cascade' }),
        mediaId: uuid()
            .notNull()
            .references(() => mediaAssets.id),
        position: position()
    },
    (table) => [
        primaryKey({ columns: [table.newsItemId, table.mediaId] }),
        index().on(table.mediaId)
    ]
);

export const services = pgTable(
    'services',
    {
        id: primaryId(),
        site: siteEnum().notNull(),
        name: text().notNull(),
        slug: text().notNull(),
        summary: text(),
        description: text(),
        coverMediaId: optionalMedia(),
        ...seo(),
        position: position(),
        status: status(),
        ...trashTimestamps()
    },
    (table) => [unique().on(table.site, table.slug)]
);

export const branches = pgTable('branches', {
    id: primaryId(),
    kind: branchKindEnum().notNull(),
    name: text().notNull(),
    slug: text().notNull().unique(),
    description: text(),
    address: text(),
    locality: text().notNull(),
    province: text().notNull(),
    phone: text(),
    whatsapp: text(),
    email: text(),
    openingHours: text(),
    latitude: doublePrecision(),
    longitude: doublePrecision(),
    mapsUrl: text(),
    coverMediaId: optionalMedia(),
    ...seo(),
    position: position(),
    status: status(),
    ...trashTimestamps()
});

export const partners = pgTable('partners', {
    id: primaryId(),
    name: text(),
    logoMediaId: uuid()
        .notNull()
        .references(() => mediaAssets.id),
    websiteUrl: text(),
    position: position(),
    status: status(),
    ...trashTimestamps()
});

export const faqs = pgTable(
    'faqs',
    {
        id: primaryId(),
        site: siteEnum().notNull(),
        question: text().notNull(),
        answer: text().notNull(),
        topic: text(),
        position: position(),
        status: status(),
        ...trashTimestamps()
    },
    (table) => [index().on(table.site, table.status, table.position)]
);

export const reviews = pgTable(
    'reviews',
    {
        id: primaryId(),
        source: reviewSourceEnum().notNull(),
        authorName: text().notNull(),
        rating: integer().notNull(),
        text: text(),
        reviewedAt: utcTimestamp(),
        sourceUrl: text(),
        branchId: uuid().references(() => branches.id),
        position: position(),
        status: status(),
        ...trashTimestamps()
    },
    (table) => [check('reviews_rating_range', sql`${table.rating} between 1 and 5`)]
);

/** Fixed blocks. `data` has the shape of its key in `SITE_CONTENT_SCHEMAS`. */
export const siteContents = pgTable(
    'site_contents',
    {
        id: primaryId(),
        site: siteEnum().notNull(),
        key: text().$type<SiteContentKey>().notNull(),
        data: jsonb().$type<Record<string, unknown>>().notNull(),
        ...timestamps()
    },
    (table) => [unique().on(table.site, table.key)]
);

/** Files used by a fixed block. It repeats what `data` says to protect them. */
export const siteContentMedia = pgTable(
    'site_content_media',
    {
        siteContentId: uuid()
            .notNull()
            .references(() => siteContents.id, { onDelete: 'cascade' }),
        mediaId: uuid()
            .notNull()
            .references(() => mediaAssets.id)
    },
    (table) => [
        primaryKey({ columns: [table.siteContentId, table.mediaId] }),
        index().on(table.mediaId)
    ]
);

/** Permanent redirects of each site. */
export const redirects = pgTable(
    'redirects',
    {
        id: primaryId(),
        site: siteEnum().notNull(),
        fromPath: text().notNull(),
        toPath: text().notNull(),
        origin: redirectOriginEnum().notNull(),
        note: text(),
        ...timestamps()
    },
    (table) => [
        unique().on(table.site, table.fromPath),
        index().on(table.site, table.toPath),
        check('redirects_different_paths', sql`${table.fromPath} <> ${table.toPath}`),
        check('redirects_target_format', sql`${table.toPath} like '/%/' or ${table.toPath} = '/'`),
        check('redirects_target_without_html', sql`${table.toPath} not like '%.html%'`)
    ]
);
