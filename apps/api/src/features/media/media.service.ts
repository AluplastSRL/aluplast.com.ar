import {
    branches,
    categories,
    type Database,
    finishes,
    lines,
    mediaAssets,
    newsMedia,
    partners,
    productMedia,
    projectMedia,
    services as serviceTable,
    siteContentMedia
} from '@repo/db';
import {
    MEDIA_LIMITS,
    type MediaAdminResponse,
    type MediaKind,
    type MediaListQuery,
    type MediaPublic,
    type MediaUploadRequest,
    type YoutubeMediaInsert
} from '@repo/schemas';
import { and, count, desc, eq, inArray, isNotNull, isNull } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { diffRows, lastName, recordAudit } from '../../core/audit.ts';
import type { AppServices } from '../../core/context.ts';
import { ApiError, invalidField } from '../../core/errors.ts';
import { containsText, firstOr404, pageWindow } from '../../core/query.ts';
import type { MediaStorage } from './storage.ts';

export type MediaRow = typeof mediaAssets.$inferSelect;

const EXTENSIONS: Readonly<Record<string, string>> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'application/pdf': 'pdf'
};

/** Every column that uses a file. A new one must be added here. */
const REFERENCES: readonly PgColumn[] = [
    categories.coverMediaId,
    lines.coverMediaId,
    finishes.swatchMediaId,
    productMedia.mediaId,
    projectMedia.mediaId,
    newsMedia.mediaId,
    serviceTable.coverMediaId,
    branches.coverMediaId,
    partners.logoMediaId,
    siteContentMedia.mediaId
];

/** Delivery address of a file. */
export function mediaUrl({
    apiUrl,
    media: { provider, storageKey }
}: {
    readonly apiUrl: string;
    readonly media: Pick<MediaRow, 'provider' | 'storageKey'>;
}): string {
    if (provider === 'youtube') return `https://www.youtube-nocookie.com/embed/${storageKey}`;
    if (provider === 'local') return `${apiUrl}/api/v1/local-media/${storageKey}`;
    throw new Error('Cloudinary is not connected yet');
}

/** File as shown to visitors. */
export function toPublicMedia({
    apiUrl,
    media
}: {
    readonly apiUrl: string;
    readonly media: MediaRow;
}): MediaPublic {
    const { id, kind, provider, width, height, altText } = media;
    return { id, kind, provider, url: mediaUrl({ apiUrl, media }), width, height, altText };
}

/** File as shown in the panel. */
export function toAdminMedia({
    apiUrl,
    media
}: {
    readonly apiUrl: string;
    readonly media: MediaRow;
}): MediaAdminResponse {
    return { ...media, url: mediaUrl({ apiUrl, media }) };
}

/** Loads files by id, ready to be used in public responses. */
export async function loadPublicMedia({
    db,
    apiUrl,
    ids
}: {
    readonly db: Database;
    readonly apiUrl: string;
    readonly ids: readonly (string | null)[];
}): Promise<ReadonlyMap<string, MediaPublic>> {
    const wanted = [...new Set(ids.filter((id) => id !== null))];
    if (wanted.length === 0) return new Map();
    const rows = await db.select().from(mediaAssets).where(inArray(mediaAssets.id, wanted));
    return new Map(rows.map((media) => [media.id, toPublicMedia({ apiUrl, media })]));
}

/**
 * Checks that the files exist, are confirmed and have the right kind. The shared lock
 * keeps them out of the trash until the content that uses them is saved.
 */
export async function assertUsableMedia({
    db,
    ids,
    kinds,
    path
}: {
    readonly db: Database;
    readonly ids: readonly (string | null | undefined)[];
    readonly kinds: readonly MediaKind[];
    readonly path: string;
}): Promise<void> {
    const wanted = [...new Set(ids.filter((id) => typeof id === 'string'))];
    if (wanted.length === 0) return;
    const usable = await db
        .select({ id: mediaAssets.id })
        .from(mediaAssets)
        .where(
            and(
                inArray(mediaAssets.id, wanted),
                inArray(mediaAssets.kind, [...kinds]),
                eq(mediaAssets.status, 'ready'),
                isNull(mediaAssets.deletedAt)
            )
        )
        .for('share');
    if (usable.length !== wanted.length) {
        throw invalidField({
            path,
            message: `Must be uploaded files of kind: ${kinds.join(', ')}`
        });
    }
}

type Services = Pick<AppServices, 'db' | 'config'> & { readonly storage: MediaStorage };

interface Change {
    readonly services: Services;
    readonly actorId: string;
}

/** Lists the library, most recent first. */
export async function listMedia({
    services: { db, config },
    query
}: {
    readonly services: Services;
    readonly query: MediaListQuery;
}) {
    const where = and(
        query.deleted === true ? isNotNull(mediaAssets.deletedAt) : isNull(mediaAssets.deletedAt),
        containsText({ columns: [mediaAssets.originalName, mediaAssets.altText], text: query.q }),
        query.kind === undefined ? undefined : eq(mediaAssets.kind, query.kind)
    );
    const { limit, offset } = pageWindow(query);
    const [rows, [total]] = await Promise.all([
        db
            .select()
            .from(mediaAssets)
            .where(where)
            .orderBy(desc(mediaAssets.createdAt), mediaAssets.id)
            .limit(limit)
            .offset(offset),
        db.select({ value: count() }).from(mediaAssets).where(where)
    ]);
    return {
        items: rows.map((media) => toAdminMedia({ apiUrl: config.apiUrl, media })),
        total: total?.value ?? 0,
        page: query.page,
        pageSize: query.pageSize
    };
}

/** Finds a file, also in the trash. */
export async function getMedia({ db, id }: { readonly db: Database; readonly id: string }) {
    return firstOr404(await db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1));
}

/** Registers a pending file and returns how to send it. */
export async function requestUpload({
    services: { db, config, storage },
    actorId,
    input
}: Change & { readonly input: MediaUploadRequest }) {
    // The name of the visitor's file is only informative: it never becomes a path.
    const storageKey = `${crypto.randomUUID()}.${EXTENSIONS[input.mimeType] ?? 'bin'}`;
    const upload = await storage.createUpload({ storageKey, byteSize: input.byteSize });
    const media = await db.transaction(async (tx) => {
        const row = firstOr404(
            await tx
                .insert(mediaAssets)
                .values({ ...input, provider: storage.provider, storageKey })
                .returning()
        );
        await recordAudit({
            db: tx,
            actorId,
            action: 'create',
            entity: 'media',
            entityId: row.id
        });
        return row;
    });
    return { media: toAdminMedia({ apiUrl: config.apiUrl, media }), upload };
}

/** Confirms an upload with the data of the received file, not with the announced one. */
export async function confirmUpload({
    services: { db, storage },
    actorId,
    id
}: Change & { readonly id: string }): Promise<MediaRow> {
    return db.transaction(async (tx) => {
        const media = firstOr404(
            await tx
                .select()
                .from(mediaAssets)
                .where(and(eq(mediaAssets.id, id), isNull(mediaAssets.deletedAt)))
                .for('update')
        );
        if (media.status === 'ready') return media;
        const file = await storage.inspect({ storageKey: media.storageKey });
        if (file === null) {
            throw new ApiError({ code: 'conflict', message: 'The file has not been received yet' });
        }
        const limits = MEDIA_LIMITS[media.kind];
        if (file.mimeType !== media.mimeType || file.byteSize > limits.bytes) {
            await storage.remove({ storageKey: media.storageKey });
            throw invalidField({ path: 'file', message: 'The content is not what was announced' });
        }
        const { byteSize, width, height } = file;
        const confirmed = firstOr404(
            await tx
                .update(mediaAssets)
                .set({ status: 'ready', byteSize, width, height })
                .where(eq(mediaAssets.id, id))
                .returning()
        );
        await recordAudit({
            db: tx,
            actorId,
            action: 'update',
            entity: 'media',
            entityId: id,
            changes: { status: { from: media.status, to: confirmed.status } }
        });
        return confirmed;
    });
}

/** Whether a signed upload address still has a file to receive. */
export async function isUploadPending({
    db,
    storageKey
}: {
    readonly db: Database;
    readonly storageKey: string;
}): Promise<boolean> {
    const rows = await db
        .select({ id: mediaAssets.id })
        .from(mediaAssets)
        .where(
            and(
                eq(mediaAssets.storageKey, storageKey),
                eq(mediaAssets.status, 'pending'),
                isNull(mediaAssets.deletedAt)
            )
        );
    return rows.length > 0;
}

/**
 * Adds a video that is already published on YouTube. Each one is kept once: adding it again
 * gives the same file with the title it had. If it is in the trash it comes back only for
 * who can restore.
 */
export async function addYoutubeVideo({
    services: { db },
    actorId,
    canRestore,
    input
}: Change & {
    readonly canRestore: boolean;
    readonly input: YoutubeMediaInsert;
}): Promise<MediaRow> {
    return db.transaction(async (tx) => {
        const [created] = await tx
            .insert(mediaAssets)
            .values({
                kind: 'video',
                status: 'ready',
                provider: 'youtube',
                storageKey: input.videoId,
                originalName: input.title,
                altText: input.altText ?? null
            })
            .onConflictDoNothing({ target: [mediaAssets.provider, mediaAssets.storageKey] })
            .returning();
        if (created !== undefined) {
            await recordAudit({
                db: tx,
                actorId,
                action: 'create',
                entity: 'media',
                entityId: created.id
            });
            return created;
        }
        const known = firstOr404(
            await tx
                .select()
                .from(mediaAssets)
                .where(
                    and(
                        eq(mediaAssets.provider, 'youtube'),
                        eq(mediaAssets.storageKey, input.videoId)
                    )
                )
                .for('update')
        );
        if (known.deletedAt === null) return known;
        if (!canRestore) {
            throw new ApiError({ code: 'forbidden', message: 'The video is in the trash' });
        }
        await recordAudit({
            db: tx,
            actorId,
            action: 'restore',
            entity: 'media',
            entityId: known.id
        });
        return firstOr404(
            await tx
                .update(mediaAssets)
                .set({ deletedAt: null })
                .where(eq(mediaAssets.id, known.id))
                .returning()
        );
    });
}

/** Changes the alternative text. */
export async function updateMedia({
    services: { db },
    actorId,
    id,
    altText
}: Change & {
    readonly id: string;
    readonly altText: string | null | undefined;
}): Promise<MediaRow> {
    return db.transaction(async (tx) => {
        const before = firstOr404(
            await tx
                .select()
                .from(mediaAssets)
                .where(and(eq(mediaAssets.id, id), isNull(mediaAssets.deletedAt)))
                .for('update')
        );
        const after = firstOr404(
            await tx.update(mediaAssets).set({ altText }).where(eq(mediaAssets.id, id)).returning()
        );
        await recordAudit({
            db: tx,
            actorId,
            action: 'update',
            entity: 'media',
            entityId: id,
            changes: diffRows({ before, after })
        });
        return after;
    });
}

async function assertUnused({
    db,
    id
}: {
    readonly db: Database;
    readonly id: string;
}): Promise<void> {
    for (const column of REFERENCES) {
        const used = await db
            .select({ id: column })
            .from(column.table)
            .where(eq(column, id))
            .limit(1);
        if (used.length > 0) {
            throw new ApiError({
                code: 'conflict',
                message: 'The file is in use. Remove it from the content first'
            });
        }
    }
}

/** Sends a file to the trash, takes it out or deletes it for good. */
export async function changeMediaTrash({
    services: { db, storage },
    actorId,
    id,
    action
}: Change & {
    readonly id: string;
    readonly action: 'delete' | 'restore' | 'purge';
}): Promise<MediaRow> {
    const media = await db.transaction(async (tx) => {
        const isInTrash = action !== 'delete';
        const row = firstOr404(
            await tx
                .select()
                .from(mediaAssets)
                .where(
                    and(
                        eq(mediaAssets.id, id),
                        isInTrash ? isNotNull(mediaAssets.deletedAt) : isNull(mediaAssets.deletedAt)
                    )
                )
                .for('update')
        );
        if (action !== 'restore') await assertUnused({ db: tx, id });
        if (action === 'purge') {
            await tx.delete(mediaAssets).where(eq(mediaAssets.id, id));
        } else {
            const deletedAt = action === 'delete' ? new Date().toISOString() : null;
            await tx.update(mediaAssets).set({ deletedAt }).where(eq(mediaAssets.id, id));
        }
        await recordAudit({
            db: tx,
            actorId,
            action,
            entity: 'media',
            entityId: id,
            changes: action === 'purge' ? lastName(row.originalName) : null
        });
        return row;
    });
    // After the transaction: a failure here leaves an unused file, never a broken page.
    if (action === 'purge' && media.provider === storage.provider) {
        await storage.remove({ storageKey: media.storageKey });
    }
    return media;
}
