import {
    MEDIA_LIMITS,
    type MediaAdminResponse,
    type MediaKind,
    type MediaUploadTicket,
    mediaAdminResponseSchema,
    mediaUploadTicketSchema,
    type YoutubeMediaInsert
} from '@repo/schemas';
import { queryOptions } from '@tanstack/react-query';
import { apiRequest } from '../../lib/api-client.ts';
import { ApiRequestError } from '../../lib/api-error.ts';

const PATH = '/api/v1/admin/media';

export const mediaQuery = ({ id }: { readonly id: string }) =>
    queryOptions({
        queryKey: ['media', id],
        // A file never changes: only its description, which updates this data.
        staleTime: 10 * 60_000,
        queryFn: ({ signal }) =>
            apiRequest({ path: `${PATH}/${id}`, schema: mediaAdminResponseSchema, signal })
    });

/** A picture loaded before its description was asked for. */
export const isUndescribed = ({
    kind,
    altText
}: Pick<MediaAdminResponse, 'kind' | 'altText'>): boolean => kind === 'image' && altText === null;

const MEGABYTE = 1024 * 1024;

const FORMATS: Readonly<Record<MediaKind, string>> = {
    image: 'JPG, PNG, WebP o AVIF',
    video: 'MP4 o WebM',
    document: 'PDF'
};

/** Formats and size that some kinds of file accept, for people. */
export const describeLimits = ({ kinds }: { readonly kinds: readonly MediaKind[] }) =>
    kinds
        .map((kind) => `${FORMATS[kind]}, de hasta ${MEDIA_LIMITS[kind].bytes / MEGABYTE} MB.`)
        .join(' ');

/** Which of the accepted kinds a file is, according to its format. */
export const kindOf = ({
    file,
    kinds
}: {
    readonly file: Pick<File, 'type'>;
    readonly kinds: readonly MediaKind[];
}): MediaKind | undefined =>
    kinds.find((kind) => MEDIA_LIMITS[kind].mimeTypes.some((type) => type === file.type));

/** Reason why a file cannot be uploaded, or `null` if it can. The API checks it again. */
export function checkFile({
    file,
    kinds
}: {
    readonly file: Pick<File, 'type' | 'size'>;
    readonly kinds: readonly MediaKind[];
}): string | null {
    const kind = kindOf({ file, kinds });
    if (kind === undefined) return `El formato no sirve. Use ${describeLimits({ kinds })}`;
    if (file.size === 0) return 'El archivo está vacío.';
    if (file.size > MEDIA_LIMITS[kind].bytes) {
        return `Es demasiado grande. Use ${describeLimits({ kinds: [kind] })}`;
    }
    return null;
}

/** Links a video of YouTube. Nothing is uploaded. */
export const addYoutubeVideo = (video: YoutubeMediaInsert) =>
    apiRequest({
        path: `${PATH}/youtube`,
        method: 'POST',
        body: video,
        schema: mediaAdminResponseSchema
    });

/** Longest wait without sending anything. A large file can take much more in total. */
const STALLED_MS = 60_000;

/** Sends the file straight to the storage. `fetch` cannot tell how much was sent. */
function sendFile({
    upload: { method, url, fields },
    file,
    onProgress,
    signal
}: {
    readonly upload: MediaUploadTicket['upload'];
    readonly file: File;
    readonly onProgress: (percent: number) => void;
    readonly signal: AbortSignal;
}): Promise<void> {
    return new Promise((resolve, reject) => {
        const fail = () =>
            reject(new ApiRequestError({ code: 'network', message: 'The file was not received' }));
        const request = new XMLHttpRequest();
        let timer: ReturnType<typeof setTimeout> | undefined;
        const waitMore = () => {
            clearTimeout(timer);
            timer = setTimeout(() => request.abort(), STALLED_MS);
        };
        request.onloadend = () => clearTimeout(timer);
        request.open(method, url);
        request.upload.onprogress = ({ loaded, total }) => {
            waitMore();
            if (total > 0) onProgress(Math.round((loaded / total) * 100));
        };
        request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : fail());
        request.onerror = fail;
        request.onabort = fail;
        waitMore();
        signal.addEventListener('abort', () => request.abort(), { once: true });
        if (method === 'PUT') {
            request.send(file);
            return;
        }
        const form = new FormData();
        for (const [name, value] of Object.entries(fields)) form.append(name, value);
        form.append('file', file);
        request.send(form);
    });
}

/** Uploads a file in its three steps: ask for an address, send it and confirm it. */
export async function uploadMedia({
    file,
    kind,
    altText,
    onProgress,
    signal
}: {
    readonly file: File;
    readonly kind: MediaKind;
    readonly altText: string | null;
    readonly onProgress: (percent: number) => void;
    readonly signal: AbortSignal;
}): Promise<MediaAdminResponse> {
    const { media, upload } = await apiRequest({
        path: `${PATH}/uploads`,
        method: 'POST',
        body: {
            kind,
            originalName: file.name.slice(-255),
            mimeType: file.type,
            byteSize: file.size,
            altText
        },
        schema: mediaUploadTicketSchema,
        signal
    });
    await sendFile({ upload, file, onProgress, signal });
    return apiRequest({
        path: `${PATH}/${media.id}/confirm`,
        method: 'POST',
        schema: mediaAdminResponseSchema,
        signal
    });
}

export const updateAltText = ({ id, altText }: { readonly id: string; readonly altText: string }) =>
    apiRequest({
        path: `${PATH}/${id}`,
        method: 'PATCH',
        body: { altText },
        schema: mediaAdminResponseSchema
    });
