import { createWriteStream } from 'node:fs';
import { link, mkdir, open, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { MediaProvider, MediaUploadTicket } from '@repo/schemas';
import type { ApiConfig } from '../../core/config.ts';
import { ApiError } from '../../core/errors.ts';
import { createSignedToken } from '../../core/signed-token.ts';
import { type FileInfo, readFileInfo } from './image-info.ts';

export interface StoredFile extends FileInfo {
    readonly byteSize: number;
}

/**
 * Where uploaded files live. Cloudinary will be another implementation: the routes and
 * the rest of the API only know this interface.
 */
export interface MediaStorage {
    readonly provider: MediaProvider;
    /** Address and fields that the browser uses to send the file directly. */
    readonly createUpload: (input: {
        readonly storageKey: string;
        readonly byteSize: number;
    }) => Promise<MediaUploadTicket['upload']>;
    /** Real data of the received file, or `null` if there is none. */
    readonly inspect: (input: { readonly storageKey: string }) => Promise<StoredFile | null>;
    readonly remove: (input: { readonly storageKey: string }) => Promise<void>;
}

const UPLOAD_MINUTES = 15;
const KEY_PATTERN = /^[a-z0-9-]+\.[a-z0-9]+$/;

/** Path of a local file. The key pattern leaves no way out of the folder. */
export function localFilePath({
    directory,
    storageKey
}: {
    readonly directory: string;
    readonly storageKey: string;
}): string {
    if (!KEY_PATTERN.test(storageKey)) throw new Error('Invalid storage key');
    return path.join(path.resolve(directory), storageKey);
}

/** Saves a received file, only when complete, within its size and if there was none. */
export async function writeLocalFile({
    directory,
    storageKey,
    byteSize,
    body
}: {
    readonly directory: string;
    readonly storageKey: string;
    readonly byteSize: number;
    readonly body: ReadableStream<Uint8Array>;
}): Promise<void> {
    const target = localFilePath({ directory, storageKey });
    const partial = `${target}.${crypto.randomUUID()}.part`;
    await mkdir(path.dirname(target), { recursive: true });
    let received = 0;
    const limit = new Transform({
        transform(chunk: Buffer, _encoding, done) {
            received += chunk.length;
            const error = new ApiError({
                code: 'payload_too_large',
                message: 'The file is larger than announced'
            });
            if (received > byteSize) done(error);
            else done(null, chunk);
        }
    });
    try {
        const source = Readable.fromWeb(body as Parameters<typeof Readable.fromWeb>[0]);
        await pipeline(source, limit, createWriteStream(partial));
        // Unlike a rename, it fails instead of replacing a file that may be in use.
        await link(partial, target);
    } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'EEXIST') {
            throw new ApiError({ code: 'conflict', message: 'The file was already received' });
        }
        throw error;
    } finally {
        await rm(partial, { force: true });
    }
}

/** Development storage in a local folder. It never contacts an external service. */
export function createLocalStorage({ config }: { readonly config: ApiConfig }): MediaStorage {
    const { mediaDirectory: directory } = config;
    return {
        provider: 'local',
        createUpload: async ({ storageKey, byteSize }) => {
            const token = createSignedToken({
                secret: config.authSecret,
                purpose: 'upload',
                value: JSON.stringify({ storageKey, byteSize }),
                expiresAt: new Date(Date.now() + UPLOAD_MINUTES * 60_000)
            });
            return {
                method: 'PUT',
                url: `${config.apiUrl}/api/v1/local-uploads/${token}`,
                fields: {}
            };
        },
        inspect: async ({ storageKey }) => {
            const file = localFilePath({ directory, storageKey });
            const stats = await stat(file).catch(() => null);
            if (stats === null) return null;
            const handle = await open(file);
            try {
                // Enough to reach the size of a JPEG with long metadata.
                const { buffer, bytesRead } = await handle.read({
                    buffer: Buffer.alloc(Math.min(stats.size, 512 * 1024))
                });
                const info = readFileInfo({ bytes: buffer.subarray(0, bytesRead) });
                return {
                    mimeType: info?.mimeType ?? 'application/octet-stream',
                    width: info?.width ?? null,
                    height: info?.height ?? null,
                    byteSize: stats.size
                };
            } finally {
                await handle.close();
            }
        },
        remove: async ({ storageKey }) =>
            rm(localFilePath({ directory, storageKey }), { force: true })
    };
}

/** Production has no storage until Cloudinary is connected, and says so. */
export function createUnavailableStorage(): MediaStorage {
    const reject = async (): Promise<never> => {
        throw new ApiError({ code: 'unavailable', message: 'File storage is not configured' });
    };
    return { provider: 'local', createUpload: reject, inspect: reject, remove: reject };
}
