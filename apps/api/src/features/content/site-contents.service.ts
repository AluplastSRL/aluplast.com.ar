import { type Database, siteContentMedia, siteContents } from '@repo/db';
import {
    parseSiteContent,
    type Site,
    type SiteContentKey,
    type SiteContentsPublicResponse,
    siteContentMediaIds,
    siteContentsPublicResponseSchema
} from '@repo/schemas';
import { and, asc, eq } from 'drizzle-orm';
import { diffRows, recordAudit } from '../../core/audit.ts';
import { validationError } from '../../core/errors.ts';
import { firstOr404 } from '../../core/query.ts';
import { assertUsableMedia, loadPublicMedia } from '../media/media.service.ts';

/** Fixed blocks of a site, for the panel. */
export async function listSiteContents({
    db,
    site
}: {
    readonly db: Database;
    readonly site: Site;
}) {
    return db
        .select()
        .from(siteContents)
        .where(eq(siteContents.site, site))
        .orderBy(asc(siteContents.key));
}

/** Creates or replaces a block, after checking it with the schema of its key. */
export async function replaceSiteContent({
    db,
    actorId,
    site,
    key,
    data: input
}: {
    readonly db: Database;
    readonly actorId: string;
    readonly site: Site;
    readonly key: SiteContentKey;
    readonly data: Readonly<Record<string, unknown>>;
}) {
    const parsed = parseSiteContent({ key, data: input });
    if (!parsed.success) throw validationError({ issues: parsed.error.issues });
    const { data } = parsed;
    return db.transaction(async (tx) => {
        const isBlock = and(eq(siteContents.site, site), eq(siteContents.key, key));
        const [before] = await tx.select().from(siteContents).where(isBlock).for('update');
        for (const [field, value] of Object.entries(data)) {
            if (!field.endsWith('MediaId')) continue;
            await assertUsableMedia({
                db: tx,
                ids: [value as string | null],
                kinds: [field === 'videoMediaId' ? 'video' : 'image'],
                path: field
            });
        }
        const after = firstOr404(
            await tx
                .insert(siteContents)
                .values({ site, key, data })
                .onConflictDoUpdate({
                    target: [siteContents.site, siteContents.key],
                    set: { data, updatedAt: new Date().toISOString() }
                })
                .returning()
        );
        await tx.delete(siteContentMedia).where(eq(siteContentMedia.siteContentId, after.id));
        const mediaIds = [...new Set(siteContentMediaIds({ data }))];
        if (mediaIds.length > 0) {
            await tx
                .insert(siteContentMedia)
                .values(mediaIds.map((mediaId) => ({ siteContentId: after.id, mediaId })));
        }
        await recordAudit({
            db: tx,
            actorId,
            action: 'update',
            entity: 'site_content',
            entityId: after.id,
            changes: diffRows({ before: before?.data ?? {}, after: data })
        });
        return after;
    });
}

/** Every block of a site with the files that they use. */
export async function getPublicSiteContents({
    db,
    apiUrl,
    site
}: {
    readonly db: Database;
    readonly apiUrl: string;
    readonly site: Site;
}): Promise<SiteContentsPublicResponse> {
    const rows = await listSiteContents({ db, site });
    const ids = rows.flatMap((row) => siteContentMediaIds({ data: row.data }));
    const media = await loadPublicMedia({ db, apiUrl, ids });
    return siteContentsPublicResponseSchema.parse({
        contents: Object.fromEntries(rows.map((row) => [row.key, row.data])),
        media: [...media.values()]
    });
}
