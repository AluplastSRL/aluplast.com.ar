import {
    branches,
    categories,
    type Database,
    newsItems,
    productPublications,
    products,
    projects,
    redirects,
    services
} from '@repo/db';
import {
    buildPagePath,
    type PageKind,
    type RedirectInsert,
    type RedirectListQuery,
    type RedirectUpdate,
    type Site,
    type SitemapResponse
} from '@repo/schemas';
import { and, asc, count, eq, isNotNull, isNull } from 'drizzle-orm';
import { diffRows, recordAudit } from '../../core/audit.ts';
import { ApiError, invalidField } from '../../core/errors.ts';
import { containsText, firstOr404, pageWindow } from '../../core/query.ts';
import {
    isCategoryVisible,
    isProductVisible,
    parentCategories
} from '../products/product-cards.ts';
import { lockRedirects, repointRedirects } from './page-address.ts';

type SitemapItem = SitemapResponse['items'][number];

/** Every published page of a site. */
export async function listPages({
    db,
    site
}: {
    readonly db: Database;
    readonly site: Site;
}): Promise<SitemapItem[]> {
    const visible = (table: typeof projects | typeof services | typeof newsItems) =>
        and(eq(table.site, site), eq(table.status, 'published'), isNull(table.deletedAt));
    const [ofCategories, ofProducts, ofProjects, ofNews, ofServices, ofBranches] =
        await Promise.all([
            db
                .select({ slug: categories.slug, updatedAt: categories.updatedAt })
                .from(categories)
                .leftJoin(parentCategories, eq(parentCategories.id, categories.parentId))
                .where(and(eq(categories.site, site), isCategoryVisible))
                .orderBy(asc(categories.slug)),
            db
                .select({
                    slug: productPublications.slug,
                    updatedAt: products.updatedAt,
                    publicationUpdatedAt: productPublications.updatedAt
                })
                .from(productPublications)
                .innerJoin(products, eq(products.id, productPublications.productId))
                .where(isProductVisible({ site }))
                .orderBy(asc(productPublications.slug)),
            db
                .select({ slug: projects.slug, updatedAt: projects.updatedAt })
                .from(projects)
                .where(visible(projects))
                .orderBy(asc(projects.slug)),
            db
                .select({ slug: newsItems.slug, updatedAt: newsItems.updatedAt })
                .from(newsItems)
                .where(and(visible(newsItems), isNotNull(newsItems.slug)))
                .orderBy(asc(newsItems.slug)),
            db
                .select({ slug: services.slug, updatedAt: services.updatedAt })
                .from(services)
                .where(visible(services))
                .orderBy(asc(services.slug)),
            db
                .select({ slug: branches.slug, updatedAt: branches.updatedAt })
                .from(branches)
                .where(and(eq(branches.status, 'published'), isNull(branches.deletedAt)))
                .orderBy(asc(branches.slug))
        ]);
    const as = (
        kind: PageKind,
        rows: readonly { readonly slug: string | null; readonly updatedAt: string }[]
    ) => rows.flatMap(({ slug, updatedAt }) => (slug === null ? [] : [{ kind, slug, updatedAt }]));
    const latest = ofProducts.map(({ slug, updatedAt, publicationUpdatedAt }) => ({
        slug,
        updatedAt: [updatedAt, publicationUpdatedAt].sort().at(-1) ?? updatedAt
    }));
    return [
        ...as('category', ofCategories),
        ...as('product', latest),
        ...as('project', ofProjects),
        ...as('news', ofNews),
        ...as('service', ofServices),
        ...as('branch', ofBranches)
    ];
}

/**
 * The sites treat an address with and without its final slash as the same one, so it is
 * always saved with it. Files such as `/a.html` stay as they are.
 */
function normalizePath(path: string): string {
    const isFile = /\.[^/]*$/.test(path);
    return isFile || path.endsWith('/') ? path : `${path}/`;
}

/** Checks that a redirect hides no page and does not start a chain or a loop. */
async function assertUsefulRedirect({
    db,
    site,
    fromPath,
    toPath,
    id
}: {
    readonly db: Database;
    readonly site: Site;
    readonly fromPath: string;
    readonly toPath: string;
    readonly id?: string;
}): Promise<void> {
    if (fromPath === toPath) {
        throw invalidField({ path: 'toPath', message: 'Must be different from the old path' });
    }
    const pages = await listPages({ db, site });
    // A published category hidden by its parent becomes visible without any change of its own.
    const hidden = await db
        .select({ slug: categories.slug })
        .from(categories)
        .where(
            and(
                eq(categories.site, site),
                eq(categories.status, 'published'),
                isNull(categories.deletedAt)
            )
        );
    const isPage = [...pages, ...hidden.map(({ slug }) => ({ kind: 'category' as const, slug }))]
        .map(buildPagePath)
        .includes(fromPath);
    if (fromPath === '/' || isPage) {
        throw invalidField({ path: 'fromPath', message: 'Is the address of a published page' });
    }
    const [next] = await db
        .select({ id: redirects.id })
        .from(redirects)
        .where(and(eq(redirects.site, site), eq(redirects.fromPath, toPath)));
    if (next !== undefined && next.id !== id) {
        throw invalidField({ path: 'toPath', message: 'Is another redirect. Use its destination' });
    }
}

/** Lists the redirects of the panel. */
export async function listRedirects({
    db,
    query
}: {
    readonly db: Database;
    readonly query: RedirectListQuery;
}) {
    const { site, origin, q, page, pageSize } = query;
    const where = and(
        site && eq(redirects.site, site),
        origin && eq(redirects.origin, origin),
        containsText({ columns: [redirects.fromPath, redirects.toPath], text: q })
    );
    const { limit, offset } = pageWindow(query);
    const [items, [total]] = await Promise.all([
        db
            .select()
            .from(redirects)
            .where(where)
            .orderBy(asc(redirects.site), asc(redirects.fromPath))
            .limit(limit)
            .offset(offset),
        db.select({ value: count() }).from(redirects).where(where)
    ]);
    return { items, total: total?.value ?? 0, page, pageSize };
}

/** Redirects of a site, for its server to apply. */
export async function listPublicRedirects({
    db,
    site
}: {
    readonly db: Database;
    readonly site: Site;
}) {
    return db
        .select({ fromPath: redirects.fromPath, toPath: redirects.toPath })
        .from(redirects)
        .where(eq(redirects.site, site))
        .orderBy(asc(redirects.fromPath));
}

interface Change {
    readonly db: Database;
    readonly actorId: string;
}

/** Creates a manual redirect. */
export async function createRedirect({
    db,
    actorId,
    input
}: Change & { readonly input: RedirectInsert }) {
    return db.transaction(async (tx) => {
        await lockRedirects({ db: tx });
        const { site, toPath } = input;
        const fromPath = normalizePath(input.fromPath);
        await assertUsefulRedirect({ db: tx, site, fromPath, toPath });
        await repointRedirects({ db: tx, actorId, site, fromPath, toPath });
        const redirect = firstOr404(
            await tx
                .insert(redirects)
                .values({ ...input, fromPath, origin: 'manual' })
                .returning()
        );
        await recordAudit({
            db: tx,
            actorId,
            action: 'create',
            entity: 'redirect',
            entityId: redirect.id
        });
        return redirect;
    });
}

/** Edits a redirect. It becomes manual, because a person decided it. */
export async function updateRedirect({
    db,
    actorId,
    id,
    input
}: Change & { readonly id: string; readonly input: RedirectUpdate }) {
    return db.transaction(async (tx) => {
        await lockRedirects({ db: tx });
        const before = firstOr404(await tx.select().from(redirects).where(eq(redirects.id, id)));
        const { site, toPath, ...next } = { ...before, ...input };
        const fromPath = normalizePath(next.fromPath);
        await assertUsefulRedirect({ db: tx, id, site, fromPath, toPath });
        await repointRedirects({ db: tx, actorId, site, fromPath, toPath, exceptId: id });
        const after = firstOr404(
            await tx
                .update(redirects)
                .set({ ...input, fromPath, origin: 'manual' })
                .where(eq(redirects.id, id))
                .returning()
        );
        await recordAudit({
            db: tx,
            actorId,
            action: 'update',
            entity: 'redirect',
            entityId: id,
            changes: diffRows({ before, after })
        });
        return after;
    });
}

/** Deletes a redirect for good. Its old address will answer 404. */
export async function deleteRedirect({ db, actorId, id }: Change & { readonly id: string }) {
    return db.transaction(async (tx) => {
        await lockRedirects({ db: tx });
        const [deleted] = await tx.delete(redirects).where(eq(redirects.id, id)).returning();
        if (deleted === undefined) {
            throw new ApiError({ code: 'not_found', message: 'Not found' });
        }
        const { fromPath, toPath, site } = deleted;
        await recordAudit({
            db: tx,
            actorId,
            action: 'purge',
            entity: 'redirect',
            entityId: id,
            changes: {
                fromPath: { from: fromPath, to: null },
                toPath: { from: toPath, to: null },
                site: { from: site, to: null }
            }
        });
        return deleted;
    });
}
