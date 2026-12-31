import type { Buffer } from 'node:buffer';

export interface FileInfo {
    readonly mimeType: string;
    readonly width: number | null;
    readonly height: number | null;
}

const JPEG_FRAMES = new Set([
    0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf
]);

function readJpegSize(bytes: Buffer): Pick<FileInfo, 'width' | 'height'> {
    let offset = 2;
    while (offset + 9 <= bytes.length && bytes[offset] === 0xff) {
        const marker = bytes[offset + 1] ?? 0;
        if (JPEG_FRAMES.has(marker)) {
            return {
                height: bytes.readUInt16BE(offset + 5) || null,
                width: bytes.readUInt16BE(offset + 7) || null
            };
        }
        offset += 2 + bytes.readUInt16BE(offset + 2);
    }
    return { width: null, height: null };
}

/** No real image is larger, and the database could not store it. */
const MAX_SIDE = 100_000;

/**
 * Recognizes a file by its first bytes, never by its name or declared type. Sizes are
 * read only for PNG and JPEG: the final provider will report the rest.
 */
export function readFileInfo({ bytes }: { readonly bytes: Buffer }): FileInfo | null {
    const text = (start: number, end: number) => bytes.toString('latin1', start, end);
    const unknownSize = { width: null, height: null };
    if (text(0, 8) === '\x89PNG\r\n\x1a\n' && bytes.length >= 24) {
        const [width, height] = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
        if (width > MAX_SIDE || height > MAX_SIDE) return null;
        return { mimeType: 'image/png', width: width || null, height: height || null };
    }
    if (text(0, 3) === '\xff\xd8\xff') return { mimeType: 'image/jpeg', ...readJpegSize(bytes) };
    if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') {
        return { mimeType: 'image/webp', ...unknownSize };
    }
    if (text(0, 5) === '%PDF-') return { mimeType: 'application/pdf', ...unknownSize };
    if (text(0, 4) === '\x1a\x45\xdf\xa3') return { mimeType: 'video/webm', ...unknownSize };
    if (text(4, 8) === 'ftyp') {
        const isAvif = ['avif', 'avis'].includes(text(8, 12));
        return { mimeType: isAvif ? 'image/avif' : 'video/mp4', ...unknownSize };
    }
    return null;
}
