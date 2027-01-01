import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
    type MediaKind,
    mediaAdminResponseSchema,
    mediaListResponseSchema,
    mediaUploadTicketSchema
} from '@repo/schemas';
import { BlockedError, type HttpClient } from '../http-client.ts';
import { sha256 } from '../store.ts';
import { ORIGIN } from '../urls.ts';
import { type LoadApi, LoadApiError } from './api.ts';
import type { Journal } from './journal.ts';

/** Gives the content of a file of the old site, or `null` if it is not there. */
export type FileSource = (input: {
    readonly url: string;
}) => Promise<Uint8Array<ArrayBuffer> | null>;

/** Downloads each file once and keeps it on disk for the next runs. */
export function createCachedSource({
    dir,
    client
}: {
    readonly dir: string;
    readonly client: HttpClient;
}): FileSource {
    return async ({ url }) => {
        const path = join(dir, sha256({ text: url }));
        if (existsSync(path)) return new Uint8Array(await readFile(path));
        const bytes = await client.download({ url });
        if (bytes === null) return null;
        // A page of the site in maintenance must not take the place of the file.
        if (readType({ bytes }) === null) return new Uint8Array(bytes);
        await mkdir(dir, { recursive: true });
        // An interruption never leaves half a file as if it were complete.
        await writeFile(`${path}.tmp`, bytes);
        await rename(`${path}.tmp`, path);
        return new Uint8Array(bytes);
    };
}

const SIGNATURES: readonly {
    readonly mimeType: string;
    readonly kind: MediaKind;
    readonly at: number;
    readonly text: string;
}[] = [
    { mimeType: 'image/png', kind: 'image', at: 1, text: 'PNG' },
    { mimeType: 'image/jpeg', kind: 'image', at: 0, text: '\u00ff\u00d8\u00ff' },
    { mimeType: 'image/webp', kind: 'image', at: 8, text: 'WEBP' },
    { mimeType: 'image/avif', kind: 'image', at: 4, text: 'ftypavif' },
    { mimeType: 'application/pdf', kind: 'document', at: 0, text: '%PDF' }
];

/** Real type of a file. The extensions of the old site are not reliable. */
export const readType = ({ bytes }: { readonly bytes: Uint8Array }) =>
    SIGNATURES.find(
        ({ at, text }) =>
            Buffer.from(bytes.subarray(at, at + text.length)).toString('latin1') === text
    ) ?? null;

/** Name with which each file is stored. It also tells whether it was already loaded. */
const nameOf = (url: string): string => new URL(url).pathname.slice(1).slice(-255);

export interface MediaLoader {
    /** Identifiers of the files that could be loaded, in the same order. */
    readonly load: (input: {
        readonly urls: readonly string[];
        /** What the pictures show, as the old site names it. It publishes no descriptions. */
        readonly altText: string;
    }) => Promise<string[]>;
    /** Describes the files that an earlier run loaded without a text. It adds none. */
    readonly describe: (input: { readonly url: string; readonly altText: string }) => Promise<void>;
    /** Whether this run added the file, so nobody could have taken it out of its place. */
    readonly isNew: (id: string) => boolean;
}

/**
 * Uploads each file once through the API. A file that fails is written down and the rest goes
 * on without it. Without `source`, or without storage in the API, no file is loaded.
 */
export async function createMediaLoader({
    api,
    source,
    journal
}: {
    readonly api: LoadApi;
    readonly source: FileSource | null;
    readonly journal: Journal;
}): Promise<MediaLoader> {
    const stored = await api.listAll({ path: '/admin/media', schema: mediaListResponseSchema });
    const known = new Map(
        stored
            .filter(({ status }) => status === 'ready')
            .map((asset) => [
                asset.provider === 'youtube' ? asset.storageKey : asset.originalName,
                asset
            ])
    );
    const fresh = new Set<string>();
    const loading = new Map<string, Promise<string | null>>();
    let hasStorage = source !== null;

    const addVideo = async (videoId: string): Promise<string> => {
        const { id } = await api.send({
            method: 'POST',
            path: '/admin/media/youtube',
            body: { videoId, title: `YouTube ${videoId}` },
            schema: mediaAdminResponseSchema
        });
        journal.created('Videos');
        return id;
    };
    const addFile = async (url: string, altText: string): Promise<string | null> => {
        if (source === null || !hasStorage) return null;
        const bytes = await source({ url });
        const type = bytes === null ? null : readType({ bytes });
        if (bytes === null || type === null) {
            journal.problem(`${url}: ${bytes === null ? 'no está' : 'tipo no admitido'}`);
            return null;
        }
        const { mimeType, kind } = type;
        const { media, upload } = await api.send({
            method: 'POST',
            path: '/admin/media/uploads',
            body: { kind, mimeType, originalName: nameOf(url), byteSize: bytes.length, altText },
            schema: mediaUploadTicketSchema
        });
        await api.upload({ ticket: upload, bytes, mimeType });
        await api.send({
            method: 'POST',
            path: `/admin/media/${media.id}/confirm`,
            schema: mediaAdminResponseSchema
        });
        journal.created('Archivos');
        return media.id;
    };
    const describe: MediaLoader['describe'] = async ({ url, altText }) => {
        const asset = known.get(nameOf(url));
        // An earlier version of this load left the pictures without a description.
        if (asset?.kind !== 'image' || asset.altText !== null) return;
        const text = altText.slice(0, 300);
        try {
            await api.send({
                method: 'PATCH',
                path: `/admin/media/${asset.id}`,
                body: { altText: text },
                schema: mediaAdminResponseSchema
            });
            known.set(nameOf(url), { ...asset, altText: text });
            journal.created('Descripciones de fotos');
        } catch (error) {
            if (error instanceof BlockedError) throw error;
            journal.problem(`${url}: ${error instanceof Error ? error.message : 'falló'}`);
        }
    };
    const add = async (url: string, altText: string): Promise<string | null> => {
        const { origin, searchParams, hostname } = new URL(url);
        const videoId = hostname === 'www.youtube.com' ? searchParams.get('v') : null;
        const stored = known.get(videoId ?? nameOf(url));
        if (stored !== undefined) {
            await describe({ url, altText });
            return stored.id;
        }
        if (videoId === null && origin !== ORIGIN) {
            journal.note(`No se carga, está en otro sitio: ${url}`);
            return null;
        }
        try {
            const added = videoId === null ? await addFile(url, altText) : await addVideo(videoId);
            if (added !== null) fresh.add(added);
            return added;
        } catch (error) {
            // The old site refuses the access: asking for the rest would be insisting.
            if (error instanceof BlockedError) throw error;
            if (error instanceof LoadApiError && error.status === 503) {
                if (hasStorage) {
                    journal.note('La API no tiene dónde guardar archivos: se carga sin ellos.');
                }
                hasStorage = false;
                return null;
            }
            journal.problem(`${url}: ${error instanceof Error ? error.message : 'falló'}`);
            return null;
        }
    };
    return {
        describe,
        isNew: (id) => fresh.has(id),
        load: async ({ urls, altText }) => {
            const ids = await Promise.all(
                urls.map((url) => {
                    const current = loading.get(url) ?? add(url, altText.slice(0, 300));
                    loading.set(url, current);
                    return current;
                })
            );
            return ids.filter((id) => id !== null);
        }
    };
}
