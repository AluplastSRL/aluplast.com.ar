import { type Database, redirects } from '@repo/db';
import { buildPagePath, type PageKind, SITES, type Site } from '@repo/schemas';
import { and, eq, inArray } from 'drizzle-orm';
import { recordAudit } from '../../core/audit.ts';

/** Sites where a page exists. Entities without `site` belong to both. */
export function sitesOf({ site }: { readonly site: Site | undefined }): readonly Site[] {
    return site === undefined ? SITES : [site];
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
                toPath: { from: redirect.toPath, to: null }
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
        const moved = await db
            .update(redirects)
            .set({ toPath })
            .where(and(eq(redirects.site, target), eq(redirects.toPath, fromPath)))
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
