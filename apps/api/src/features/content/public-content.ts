import {
    branches,
    type Database,
    faqs,
    newsItems,
    partners,
    projects,
    reviews,
    services
} from '@repo/db';
import type {
    BranchPublicResponse,
    FaqPublicResponse,
    MediaPublic,
    NewsItemPublicListQuery,
    NewsItemPublicResponse,
    PartnerPublicResponse,
    ProjectPublicListQuery,
    ProjectPublicResponse,
    ReviewPublicResponse,
    ServicePublicResponse,
    Site
} from '@repo/schemas';
import { and, asc, count, desc, eq, isNull, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { firstOr404, pageWindow } from '../../core/query.ts';
import { loadPublicMedia, toPublicMedia } from '../media/media.service.ts';
import { newestNews } from './content-services.ts';
import { loadGalleries } from './galleries.ts';

interface Scope {
    readonly db: Database;
    readonly apiUrl: string;
}
type SiteScope = Scope & { readonly site: Site };
/** One page: by address if it is public, or by id in any state for its preview. */
type Target = { readonly slug: string } | { readonly previewId: string };

const isVisible = (table: { readonly status: PgColumn; readonly deletedAt: PgColumn }) =>
    and(eq(table.status, 'published'), isNull(table.deletedAt));

const isTarget = (
    table: {
        readonly id: PgColumn;
        readonly slug: PgColumn;
        readonly status: PgColumn;
        readonly deletedAt: PgColumn;
    },
    target: Target
) =>
    'slug' in target
        ? and(eq(table.slug, target.slug), isVisible(table))
        : and(eq(table.id, target.previewId), isNull(table.deletedAt));

/** Resolves the cover of each row. */
async function coversOf({
    db,
    apiUrl,
    rows
}: Scope & { readonly rows: readonly { readonly coverMediaId: string | null }[] }) {
    const media = await loadPublicMedia({ db, apiUrl, ids: rows.map((row) => row.coverMediaId) });
    return (row: { readonly coverMediaId: string | null }): MediaPublic | null =>
        row.coverMediaId === null ? null : (media.get(row.coverMediaId) ?? null);
}

async function toProjects({
    db,
    apiUrl,
    rows
}: Scope & {
    readonly rows: readonly (typeof projects.$inferSelect)[];
}): Promise<ProjectPublicResponse[]> {
    const ids = rows.map((row) => row.id);
    const galleries = await loadGalleries({ db, owner: 'project', ids });
    return rows.map((row) => ({
        id: row.id,
        title: row.title,
        slug: row.slug,
        description: row.description,
        location: row.location,
        year: row.year,
        isFeatured: row.isFeatured,
        media: (galleries.get(row.id) ?? []).map((media) => toPublicMedia({ apiUrl, media })),
        seoTitle: row.seoTitle,
        seoDescription: row.seoDescription
    }));
}

/** Published projects, page by page. */
export async function listPublicProjects({
    query,
    site,
    ...scope
}: SiteScope & { readonly query: ProjectPublicListQuery }) {
    const { featured, page, pageSize } = query;
    const where = and(
        eq(projects.site, site),
        isVisible(projects),
        featured === undefined ? undefined : eq(projects.isFeatured, featured)
    );
    const { limit, offset } = pageWindow(query);
    const [rows, [total]] = await Promise.all([
        scope.db
            .select()
            .from(projects)
            .where(where)
            .orderBy(asc(projects.position), desc(projects.publishedAt), asc(projects.id))
            .limit(limit)
            .offset(offset),
        scope.db.select({ value: count() }).from(projects).where(where)
    ]);
    const items = await toProjects({ ...scope, rows });
    return { items, total: total?.value ?? 0, page, pageSize };
}

export async function getPublicProject({ site, target, ...scope }: SiteScope & { target: Target }) {
    const where = and(eq(projects.site, site), isTarget(projects, target));
    const rows = await scope.db.select().from(projects).where(where);
    return firstOr404(await toProjects({ ...scope, rows }));
}

async function toNews({
    db,
    apiUrl,
    rows
}: Scope & {
    readonly rows: readonly (typeof newsItems.$inferSelect)[];
}): Promise<NewsItemPublicResponse[]> {
    const ids = rows.map((row) => row.id);
    const galleries = await loadGalleries({ db, owner: 'news_item', ids });
    return rows.map((row) => ({
        id: row.id,
        kind: row.kind,
        title: row.title,
        slug: row.slug,
        summary: row.summary,
        body: row.body,
        category: row.category,
        socialNetwork: row.socialNetwork,
        externalUrl: row.externalUrl,
        publishedAt: row.publishedAt,
        media: (galleries.get(row.id) ?? []).map((media) => toPublicMedia({ apiUrl, media })),
        seoTitle: row.seoTitle,
        seoDescription: row.seoDescription
    }));
}

/** Published news and social posts, most recent first. */
export async function listPublicNews({
    query,
    site,
    ...scope
}: SiteScope & { readonly query: NewsItemPublicListQuery }) {
    const { kind, category, page, pageSize } = query;
    const where = and(
        eq(newsItems.site, site),
        isVisible(newsItems),
        kind && eq(newsItems.kind, kind),
        category === undefined ? undefined : eq(newsItems.category, category)
    );
    const { limit, offset } = pageWindow(query);
    const [rows, [total]] = await Promise.all([
        scope.db
            .select()
            .from(newsItems)
            .where(where)
            .orderBy(newestNews, asc(newsItems.id))
            .limit(limit)
            .offset(offset),
        scope.db.select({ value: count() }).from(newsItems).where(where)
    ]);
    const items = await toNews({ ...scope, rows });
    return { items, total: total?.value ?? 0, page, pageSize };
}

export async function getPublicNews({ site, target, ...scope }: SiteScope & { target: Target }) {
    const where = and(eq(newsItems.site, site), isTarget(newsItems, target));
    const rows = await scope.db.select().from(newsItems).where(where);
    return firstOr404(await toNews({ ...scope, rows }));
}

async function readServices({
    where,
    ...scope
}: Scope & { readonly where: SQL | undefined }): Promise<ServicePublicResponse[]> {
    const rows = await scope.db
        .select()
        .from(services)
        .where(where)
        .orderBy(asc(services.position), asc(services.name));
    const cover = await coversOf({ ...scope, rows });
    return rows.map((row) => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        summary: row.summary,
        description: row.description,
        cover: cover(row),
        seoTitle: row.seoTitle,
        seoDescription: row.seoDescription
    }));
}

export const listPublicServices = ({ site, ...scope }: SiteScope) =>
    readServices({ ...scope, where: and(eq(services.site, site), isVisible(services)) });

export async function getPublicService({ site, target, ...scope }: SiteScope & { target: Target }) {
    const where = and(eq(services.site, site), isTarget(services, target));
    return firstOr404(await readServices({ ...scope, where }));
}

async function readBranches({
    where,
    ...scope
}: Scope & { readonly where: SQL | undefined }): Promise<BranchPublicResponse[]> {
    const rows = await scope.db
        .select()
        .from(branches)
        .where(where)
        .orderBy(asc(branches.position), asc(branches.name));
    const cover = await coversOf({ ...scope, rows });
    return rows.map((row) => ({
        id: row.id,
        kind: row.kind,
        name: row.name,
        slug: row.slug,
        description: row.description,
        address: row.address,
        locality: row.locality,
        province: row.province,
        phone: row.phone,
        whatsapp: row.whatsapp,
        email: row.email,
        openingHours: row.openingHours,
        latitude: row.latitude,
        longitude: row.longitude,
        mapsUrl: row.mapsUrl,
        cover: cover(row),
        seoTitle: row.seoTitle,
        seoDescription: row.seoDescription
    }));
}

/** Branches are the same in both sites. */
export const listPublicBranches = (scope: Scope) =>
    readBranches({ ...scope, where: isVisible(branches) });

export async function getPublicBranch({ target, ...scope }: Scope & { target: Target }) {
    return firstOr404(await readBranches({ ...scope, where: isTarget(branches, target) }));
}

export async function listPublicPartners({ db, apiUrl }: Scope): Promise<PartnerPublicResponse[]> {
    const rows = await db
        .select()
        .from(partners)
        .where(isVisible(partners))
        .orderBy(asc(partners.position), asc(partners.name));
    const media = await loadPublicMedia({ db, apiUrl, ids: rows.map((row) => row.logoMediaId) });
    return rows.flatMap(({ id, name, websiteUrl, logoMediaId }) => {
        const logo = media.get(logoMediaId);
        return logo === undefined ? [] : [{ id, name, websiteUrl, logo }];
    });
}

export async function listPublicFaqs({
    db,
    site
}: Omit<SiteScope, 'apiUrl'>): Promise<FaqPublicResponse[]> {
    const rows = await db
        .select()
        .from(faqs)
        .where(and(eq(faqs.site, site), isVisible(faqs)))
        .orderBy(asc(faqs.position), asc(faqs.question));
    return rows.map(({ id, question, answer, topic }) => ({ id, question, answer, topic }));
}

/** Published reviews. A hidden branch is not mentioned. */
export async function listPublicReviews({
    db
}: Pick<Scope, 'db'>): Promise<ReviewPublicResponse[]> {
    const rows = await db
        .select({ review: reviews, branchId: branches.id })
        .from(reviews)
        .leftJoin(branches, and(eq(branches.id, reviews.branchId), isVisible(branches)))
        .where(isVisible(reviews))
        .orderBy(asc(reviews.position), desc(reviews.createdAt));
    return rows.map(({ review, branchId }) => ({
        id: review.id,
        source: review.source,
        authorName: review.authorName,
        rating: review.rating,
        text: review.text,
        reviewedAt: review.reviewedAt,
        sourceUrl: review.sourceUrl,
        branchId
    }));
}
