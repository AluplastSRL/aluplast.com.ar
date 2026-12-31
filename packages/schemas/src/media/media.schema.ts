import { z } from 'zod';
import { idSchema, positionSchema, singleLine, trashFields } from '../common/fields.ts';
import {
    idParamsSchema,
    pageOf,
    paginationFields,
    searchQuerySchema,
    trashQueryFields
} from '../common/http.ts';
import { mediaKindSchema, mediaProviderSchema, mediaStatusSchema } from '../enums.ts';

/** Upload limits per kind. `bytes` is the maximum size of one file. */
export const MEDIA_LIMITS = {
    image: {
        bytes: 15 * 1024 * 1024,
        mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
    },
    video: { bytes: 200 * 1024 * 1024, mimeTypes: ['video/mp4', 'video/webm'] },
    document: { bytes: 25 * 1024 * 1024, mimeTypes: ['application/pdf'] }
} as const;

const altTextSchema = singleLine({ max: 300 });

/** Stored file. The delivery address is derived from `provider` and `storageKey`. */
export const mediaAssetSchema = z.object({
    id: idSchema,
    kind: mediaKindSchema,
    status: mediaStatusSchema,
    provider: mediaProviderSchema,
    storageKey: z.string().min(1).max(500),
    originalName: singleLine({ max: 255 }),
    mimeType: z.string().min(1).max(100).nullable(),
    byteSize: z.int().min(0).nullable(),
    width: z.int().min(1).nullable(),
    height: z.int().min(1).nullable(),
    altText: altTextSchema.nullable(),
    ...trashFields
});
export type MediaAsset = z.infer<typeof mediaAssetSchema>;

/** Requests an upload. A picture needs its description. The server decides the key and never trusts the file name. */
export const mediaUploadRequestSchema = z
    .strictObject({
        kind: mediaKindSchema,
        originalName: singleLine({ max: 255 }),
        mimeType: z.string().min(1).max(100),
        byteSize: z.int().min(1),
        altText: altTextSchema.nullable().optional()
    })
    .superRefine((value, context) => {
        if (value.kind === 'image' && !value.altText) {
            context.addIssue({
                code: 'custom',
                path: ['altText'],
                message: 'Images need a description'
            });
        }
        const limits = MEDIA_LIMITS[value.kind];
        if (!limits.mimeTypes.some((type) => type === value.mimeType)) {
            context.addIssue({
                code: 'custom',
                path: ['mimeType'],
                message: 'File type not allowed'
            });
        }
        if (value.byteSize > limits.bytes) {
            context.addIssue({ code: 'custom', path: ['byteSize'], message: 'File too large' });
        }
    });
export type MediaUploadRequest = z.infer<typeof mediaUploadRequestSchema>;

/** Links a video that is already published on YouTube. */
export const youtubeMediaInsertSchema = z.strictObject({
    videoId: z.string().regex(/^[\w-]{11}$/, 'Must be a YouTube video id'),
    title: singleLine({ max: 255 }),
    altText: altTextSchema.nullable().optional()
});
export type YoutubeMediaInsert = z.infer<typeof youtubeMediaInsertSchema>;

/** The description can be corrected but never taken away. */
export const mediaUpdateSchema = z.strictObject({ altText: altTextSchema });
export type MediaUpdate = z.infer<typeof mediaUpdateSchema>;

export const mediaIdParamsSchema = idParamsSchema;

export const mediaListQuerySchema = z.object({
    ...paginationFields,
    ...trashQueryFields,
    q: searchQuerySchema,
    kind: mediaKindSchema.optional()
});
export type MediaListQuery = z.infer<typeof mediaListQuerySchema>;

export const mediaAdminResponseSchema = mediaAssetSchema
    .extend({ url: z.string() })
    .meta({ id: 'MediaAdmin' });
export type MediaAdminResponse = z.infer<typeof mediaAdminResponseSchema>;

export const mediaListResponseSchema = pageOf({ item: mediaAdminResponseSchema }).meta({
    id: 'MediaList'
});
export type MediaListResponse = z.infer<typeof mediaListResponseSchema>;

/** Where and how to send the file. Afterwards the upload must be confirmed. */
export const mediaUploadTicketSchema = z
    .object({
        media: mediaAdminResponseSchema,
        upload: z.object({
            method: z.enum(['PUT', 'POST']),
            url: z.string(),
            fields: z.record(z.string(), z.string())
        })
    })
    .meta({ id: 'MediaUploadTicket' });
export type MediaUploadTicket = z.infer<typeof mediaUploadTicketSchema>;

/** Media as delivered to visitors: no storage details nor internal names. */
export const mediaPublicSchema = z
    .object({
        id: idSchema,
        kind: mediaKindSchema,
        provider: mediaProviderSchema,
        url: z.string(),
        width: z.int().nullable(),
        height: z.int().nullable(),
        altText: z.string().nullable()
    })
    .meta({ id: 'Media' });
export type MediaPublic = z.infer<typeof mediaPublicSchema>;

/** Ordered image or video of a project or a news item. The first one is the cover. */
export const galleryItemSchema = z.object({ mediaId: idSchema, position: positionSchema });
export type GalleryItem = z.infer<typeof galleryItemSchema>;

/** Replaces a whole gallery. The order of the list is the order on the page. */
export const galleryReplaceSchema = z.strictObject({
    mediaIds: z
        .array(idSchema)
        .max(60)
        .refine((ids) => new Set(ids).size === ids.length, { message: 'Media must be unique' })
});
export type GalleryReplace = z.infer<typeof galleryReplaceSchema>;
