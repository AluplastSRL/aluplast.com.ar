import { type Database, mediaAssets, newsItems, newsMedia, projectMedia, projects } from '@repo/db';
import type { MediaKind } from '@repo/schemas';
import { asc, eq, inArray } from 'drizzle-orm';
import { diffRows, recordAudit } from '../../core/audit.ts';
import { invalidField } from '../../core/errors.ts';
import { assertUsableMedia, type MediaRow } from '../media/media.service.ts';
import { newsService, projectService } from './content-services.ts';

export type GalleryOwner = 'project' | 'news_item';

const KINDS: readonly MediaKind[] = ['image', 'video'];

/** Files of several projects or news, in order. */
export async function loadGalleries({
    db,
    owner,
    ids
}: {
    readonly db: Database;
    readonly owner: GalleryOwner;
    readonly ids: readonly string[];
}): Promise<ReadonlyMap<string, MediaRow[]>> {
    const rows =
        owner === 'project'
            ? await db
                  .select({ ownerId: projectMedia.projectId, media: mediaAssets })
                  .from(projectMedia)
                  .innerJoin(mediaAssets, eq(mediaAssets.id, projectMedia.mediaId))
                  .where(inArray(projectMedia.projectId, [...ids]))
                  .orderBy(asc(projectMedia.position))
            : await db
                  .select({ ownerId: newsMedia.newsItemId, media: mediaAssets })
                  .from(newsMedia)
                  .innerJoin(mediaAssets, eq(mediaAssets.id, newsMedia.mediaId))
                  .where(inArray(newsMedia.newsItemId, [...ids]))
                  .orderBy(asc(newsMedia.position));
    const galleries = new Map<string, MediaRow[]>();
    for (const { ownerId, media } of rows) {
        galleries.set(ownerId, [...(galleries.get(ownerId) ?? []), media]);
    }
    return galleries;
}

/** Replaces the gallery of a project or of a news item. The first file is the cover. */
export async function replaceGallery({
    db,
    actorId,
    owner,
    id,
    mediaIds
}: {
    readonly db: Database;
    readonly actorId: string;
    readonly owner: GalleryOwner;
    readonly id: string;
    readonly mediaIds: readonly string[];
}): Promise<void> {
    await db.transaction(async (tx) => {
        if (owner === 'project') {
            await projectService.lock({ db: tx, id, isDeleted: false });
        } else {
            const { kind } = await newsService.lock({ db: tx, id, isDeleted: false });
            if (kind === 'social_post') {
                throw invalidField({ path: 'mediaIds', message: 'A post cannot be edited' });
            }
        }
        const before = await loadGalleries({ db: tx, owner, ids: [id] });
        await assertUsableMedia({ db: tx, ids: mediaIds, kinds: KINDS, path: 'mediaIds' });
        if (owner === 'project') {
            await tx.delete(projectMedia).where(eq(projectMedia.projectId, id));
        } else {
            await tx.delete(newsMedia).where(eq(newsMedia.newsItemId, id));
        }
        const table = owner === 'project' ? projects : newsItems;
        const updatedAt = new Date().toISOString();
        await tx.update(table).set({ updatedAt }).where(eq(table.id, id));
        for (const [position, mediaId] of mediaIds.entries()) {
            if (owner === 'project') {
                await tx.insert(projectMedia).values({ projectId: id, mediaId, position });
            } else {
                await tx.insert(newsMedia).values({ newsItemId: id, mediaId, position });
            }
        }
        await recordAudit({
            db: tx,
            actorId,
            action: 'update',
            entity: owner,
            entityId: id,
            changes: diffRows({
                before: { mediaIds: (before.get(id) ?? []).map((media) => media.id) },
                after: { mediaIds }
            })
        });
    });
}
