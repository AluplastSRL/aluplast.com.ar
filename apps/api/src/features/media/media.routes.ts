import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import {
    mediaAdminResponseSchema,
    mediaIdParamsSchema,
    mediaListQuerySchema,
    mediaListResponseSchema,
    mediaUpdateSchema,
    mediaUploadRequestSchema,
    mediaUploadTicketSchema,
    roleHasPermission,
    youtubeMediaInsertSchema
} from '@repo/schemas';
import { z } from 'zod';
import { doneSchema } from '../../core/content-routes.ts';
import type { AppServices } from '../../core/context.ts';
import { notFound } from '../../core/errors.ts';
import { adminRoute, createRouter, jsonBody } from '../../core/router.ts';
import { readSignedToken } from '../../core/signed-token.ts';
import {
    addYoutubeVideo,
    changeMediaTrash,
    confirmUpload,
    getMedia,
    isUploadPending,
    listMedia,
    type MediaRow,
    requestUpload,
    toAdminMedia,
    updateMedia
} from './media.service.ts';
import { localFilePath, type MediaStorage, writeLocalFile } from './storage.ts';

const tag = 'Multimedia';
const params = mediaIdParamsSchema;
const uploadSchema = z.object({ storageKey: z.string(), byteSize: z.int() });

const MIME_BY_EXTENSION: Readonly<Record<string, string>> = {
    jpg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    avif: 'image/avif',
    mp4: 'video/mp4',
    webm: 'video/webm',
    pdf: 'application/pdf'
};

/** Panel routes of the file library. */
export function createMediaRoutes({
    services: shared,
    storage
}: {
    readonly services: AppServices;
    readonly storage: MediaStorage;
}) {
    const router = createRouter();
    const services = { ...shared, storage };
    const { db } = shared;
    const show = (media: MediaRow) => toAdminMedia({ apiUrl: shared.config.apiUrl, media });

    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/media',
            tag,
            permission: 'media:read',
            summary: 'Biblioteca de archivos',
            request: { query: mediaListQuerySchema },
            response: mediaListResponseSchema
        }),
        async (c) => c.json(await listMedia({ services, query: c.req.valid('query') }), 200)
    );
    router.openapi(
        adminRoute({
            method: 'post',
            path: '/admin/media/uploads',
            tag,
            permission: 'media:write',
            summary: 'Pedir una subida. El archivo se envía directo a la dirección devuelta',
            request: { body: jsonBody({ schema: mediaUploadRequestSchema }) },
            response: mediaUploadTicketSchema
        }),
        async (c) => {
            const input = c.req.valid('json');
            return c.json(
                await requestUpload({ services, actorId: c.get('actor').id, input }),
                200
            );
        }
    );
    router.openapi(
        adminRoute({
            method: 'post',
            path: '/admin/media/youtube',
            tag,
            permission: 'media:write',
            summary: 'Agregar un video publicado en YouTube',
            request: { body: jsonBody({ schema: youtubeMediaInsertSchema }) },
            response: mediaAdminResponseSchema
        }),
        async (c) => {
            const input = c.req.valid('json');
            const { id: actorId, role } = c.get('actor');
            const canRestore = roleHasPermission({ role, permission: 'catalog:restore' });
            const media = await addYoutubeVideo({ services, actorId, canRestore, input });
            return c.json(show(media), 200);
        }
    );
    router.openapi(
        adminRoute({
            method: 'post',
            path: '/admin/media/{id}/confirm',
            tag,
            permission: 'media:write',
            summary: 'Confirmar que el archivo se envió',
            request: { params },
            response: mediaAdminResponseSchema
        }),
        async (c) => {
            const { id } = c.req.valid('param');
            const media = await confirmUpload({ services, actorId: c.get('actor').id, id });
            return c.json(show(media), 200);
        }
    );
    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/media/{id}',
            tag,
            permission: 'media:read',
            summary: 'Detalle',
            request: { params },
            response: mediaAdminResponseSchema
        }),
        async (c) => c.json(show(await getMedia({ db, id: c.req.valid('param').id })), 200)
    );
    router.openapi(
        adminRoute({
            method: 'patch',
            path: '/admin/media/{id}',
            tag,
            permission: 'media:write',
            summary: 'Cambiar el texto alternativo',
            request: { params, body: jsonBody({ schema: mediaUpdateSchema }) },
            response: mediaAdminResponseSchema
        }),
        async (c) => {
            const media = await updateMedia({
                services,
                actorId: c.get('actor').id,
                id: c.req.valid('param').id,
                altText: c.req.valid('json').altText
            });
            return c.json(show(media), 200);
        }
    );

    const actions = [
        {
            action: 'delete',
            method: 'delete',
            path: '/admin/media/{id}',
            permission: 'media:write',
            summary: 'Enviar a la papelera. Se rechaza si está en uso'
        },
        {
            action: 'restore',
            method: 'post',
            path: '/admin/media/{id}/restore',
            permission: 'catalog:restore',
            summary: 'Sacar de la papelera'
        },
        {
            action: 'purge',
            method: 'post',
            path: '/admin/media/{id}/purge',
            permission: 'catalog:restore',
            summary: 'Borrar definitivamente. Solo desde la papelera'
        }
    ] as const;
    for (const { action, ...route } of actions) {
        router.openapi(
            adminRoute({ ...route, tag, request: { params }, response: doneSchema }),
            async (c) => {
                const { id } = c.req.valid('param');
                await changeMediaTrash({ services, actorId: c.get('actor').id, id, action });
                return c.json({ done: true as const }, 200);
            }
        );
    }
    return router;
}

/**
 * Sends and serves the files of the local storage. Mounted only outside production. The
 * signed address is the authorization, as it will be with the real provider.
 */
export function createLocalMediaRoutes({ services }: { readonly services: AppServices }) {
    const { authSecret: secret, mediaDirectory: directory } = services.config;
    const router = createRouter();

    router.put('/local-uploads/:token', async (c) => {
        const token = c.req.param('token');
        const value = readSignedToken({ secret, purpose: 'upload', token });
        if (value === null || c.req.raw.body === null) throw notFound();
        const { storageKey, byteSize } = uploadSchema.parse(JSON.parse(value));
        // The signature proves who asked for it, not that the file is still expected.
        if (!(await isUploadPending({ db: services.db, storageKey }))) throw notFound();
        await writeLocalFile({ directory, storageKey, byteSize, body: c.req.raw.body });
        return c.body(null, 204);
    });

    router.get('/local-media/:key', async (c) => {
        const storageKey = c.req.param('key');
        const type = MIME_BY_EXTENSION[storageKey.split('.')[1] ?? ''];
        if (type === undefined || !/^[a-z0-9-]+\.[a-z0-9]+$/.test(storageKey)) throw notFound();
        const file = localFilePath({ directory, storageKey });
        const stats = await stat(file).catch(() => null);
        if (stats === null) throw notFound();
        const body = Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array>;
        return c.body(body, 200, {
            'Content-Type': type,
            'Content-Length': String(stats.size),
            'X-Content-Type-Options': 'nosniff'
        });
    });
    return router;
}
