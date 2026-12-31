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
    Branch,
    BranchListQuery,
    Faq,
    FaqListQuery,
    NewsItem,
    NewsItemListQuery,
    Partner,
    PartnerListQuery,
    Project,
    ProjectListQuery,
    Review,
    ReviewListQuery,
    Service,
    ServiceListQuery
} from '@repo/schemas';
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { createContentService } from '../../core/content-service.ts';
import { invalidField } from '../../core/errors.ts';
import { assertUsableMedia } from '../media/media.service.ts';

/** Checks the image that a field refers to. */
const imageField =
    (field: string) =>
    async ({
        db,
        values
    }: {
        readonly db: Database;
        readonly values: Readonly<Record<string, unknown>>;
    }): Promise<void> => {
        const id = values[field] as string | null | undefined;
        await assertUsableMedia({ db, ids: [id], kinds: ['image'], path: field });
    };

/** Most recent first; the ones without date go last. */
export const newestNews = sql`${newsItems.publishedAt} desc nulls last`;

export const projectService = createContentService<Project, ProjectListQuery>({
    table: projects,
    entity: 'project',
    pageKind: 'project',
    searchColumns: [projects.title, projects.slug, projects.location],
    orderBy: [asc(projects.position), desc(projects.createdAt)],
    filters: ({ site, featured, status }) => [
        site && eq(projects.site, site),
        featured === undefined ? undefined : eq(projects.isFeatured, featured),
        status && eq(projects.status, status)
    ]
});

export const newsService = createContentService<NewsItem, NewsItemListQuery>({
    table: newsItems,
    entity: 'news_item',
    pageKind: 'news',
    searchColumns: [newsItems.title, newsItems.summary],
    orderBy: [newestNews, desc(newsItems.createdAt)],
    filters: ({ site, kind, status }) => [
        site && eq(newsItems.site, site),
        kind && eq(newsItems.kind, kind),
        status && eq(newsItems.status, status)
    ],
    validate: async ({ values, before }) => {
        if (before !== null && values.kind !== before.kind) {
            throw invalidField({ path: 'kind', message: 'Must be the stored one' });
        }
    }
});

export const serviceService = createContentService<Service, ServiceListQuery>({
    table: services,
    entity: 'service',
    pageKind: 'service',
    searchColumns: [services.name, services.slug],
    orderBy: [asc(services.position), asc(services.name)],
    filters: ({ site, status }) => [
        site && eq(services.site, site),
        status && eq(services.status, status)
    ],
    validate: imageField('coverMediaId')
});

export const branchService = createContentService<Branch, BranchListQuery>({
    table: branches,
    entity: 'branch',
    pageKind: 'branch',
    searchColumns: [branches.name, branches.locality, branches.province],
    orderBy: [asc(branches.position), asc(branches.name)],
    filters: ({ status }) => [status && eq(branches.status, status)],
    validate: imageField('coverMediaId')
});

export const partnerService = createContentService<Partner, PartnerListQuery>({
    table: partners,
    entity: 'partner',
    searchColumns: [partners.name],
    orderBy: [asc(partners.position), asc(partners.name)],
    filters: ({ status }) => [status && eq(partners.status, status)],
    validate: imageField('logoMediaId')
});

export const faqService = createContentService<Faq, FaqListQuery>({
    table: faqs,
    entity: 'faq',
    searchColumns: [faqs.question, faqs.answer, faqs.topic],
    orderBy: [asc(faqs.position), asc(faqs.question)],
    filters: ({ site, status }) => [site && eq(faqs.site, site), status && eq(faqs.status, status)]
});

export const reviewService = createContentService<Review, ReviewListQuery>({
    table: reviews,
    entity: 'review',
    // The link of a review can lead to its author.
    privateFields: ['authorName', 'text', 'sourceUrl'],
    searchColumns: [reviews.authorName, reviews.text],
    orderBy: [asc(reviews.position), desc(reviews.createdAt)],
    filters: ({ branchId, status }) => [
        branchId ? eq(reviews.branchId, branchId) : undefined,
        status && eq(reviews.status, status)
    ],
    validate: async ({ db, values, before }) => {
        const branchId = values.branchId as string | null | undefined;
        if (typeof branchId !== 'string' || branchId === before?.branchId) return;
        const found = await db
            .select({ id: branches.id })
            .from(branches)
            .where(and(eq(branches.id, branchId), isNull(branches.deletedAt)))
            .for('share');
        if (found.length === 0) {
            throw invalidField({ path: 'branchId', message: 'Must be an existing branch' });
        }
    }
});
