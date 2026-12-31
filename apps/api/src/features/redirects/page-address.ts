import { type Database, redirects } from '@repo/db';
import { buildPagePath, type PageKind, SITES, type Site } from '@repo/schemas';
import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import { recordAudit } from '../../core/audit.ts';

/** Sites where a page exists. Entities without `site` belong to both. */
export function sitesOf({ site }: { readonly site: Site | undefined }): readonly Site[] {
    return site === undefined ? SITES : [site];
}

/**
 * Changes of redirects and addresses run one after the other until the transaction ends.
 * Otherwise two valid changes at the same time could form a loop.
 */
export async function lockRedirects({ db }: { readonly db: Database }): Promise<void> {
    await db.execute(sql`select pg_advisory_xact_lock(hashtext('redirects'))`);
}

/** Redirects that ended in an address that moved go straight to the new one. */
export async function repointRedirects({
    db,
    actorId,
    site,
    fromPath,
    toPath,
    exceptId
}: {
    readonly db: Database;
    readonly actorId: string;
    readonly site: Site;
    readonly fromPath: string;
    readonly toPath: string;
    /** Redirect that is being edited. */
    readonly exceptId?: string;
}): Promise<void> {
    const moved = await db
        .update(redirects)
        .set({ toPath })
        .where(
            and(
                eq(redirects.site, site),
                eq(redirects.toPath, fromPath),
                exceptId === undefined ? undefined : ne(redirects.id, exceptId)
            )
        )
        .returning({ id: redirects.id });
    for (const { id } of moved) {
        await recordAudit({
            db,
            actorId,
            action: 'update',
            entity: 'redirect',
            entityId: id,
            changes: { toPath: { from: fromPath, to: toPath } }
        });
    }
}

/**
 * Makes an address reachable: a redirect that starts there would hide the page. Call it
 * when a page is published or when a published page receives a new address.
 */
export async function claimAddress({
    db,
    actorId,
    sites,
    path
}: {
    readonly db: Database;
    readonly actorId: string;
    readonly sites: readonly Site[];
    readonly path: string;
}): Promise<void> {
    await lockRedirects({ db });
    const removed = await db
        .delete(redirects)
        .where(and(inArray(redirects.site, [...sites]), eq(redirects.fromPath, path)))
        .returning();
    for (const redirect of removed) {
        await recordAudit({
            db,
            actorId,
            action: 'delete',
            entity: 'redirect',
            entityId: redirect.id,
            changes: {
                fromPath: { from: redirect.fromPath, to: null },
                toPath: { from: redirect.toPath, to: null },
                site: { from: redirect.site, to: null }
            }
        });
    }
}

/** Creates the 301 of a page that changed its address. Never leaves chains or loops. */
export async function moveAddress({
    db,
    actorId,
    kind,
    site,
    fromSlug,
    toSlug
}: {
    readonly db: Database;
    readonly actorId: string;
    readonly kind: PageKind;
    readonly site: Site | undefined;
    readonly fromSlug: string;
    readonly toSlug: string;
}): Promise<void> {
    const fromPath = buildPagePath({ kind, slug: fromSlug });
    const toPath = buildPagePath({ kind, slug: toSlug });
    const sites = sitesOf({ site });
    await claimAddress({ db, actorId, sites, path: toPath });
    for (const target of sites) {
        await repointRedirects({ db, actorId, site: target, fromPath, toPath });
        const [created] = await db
            .insert(redirects)
            .values({ site: target, fromPath, toPath, origin: 'automatic' })
            .onConflictDoUpdate({
                target: [redirects.site, redirects.fromPath],
                set: { toPath, origin: 'automatic' }
            })
            .returning({ id: redirects.id });
        await recordAudit({
            db,
            actorId,
            action: 'create',
            entity: 'redirect',
            entityId: created?.id ?? null,
            changes: { fromPath: { from: null, to: fromPath }, toPath: { from: null, to: toPath } }
        });
    }
}
