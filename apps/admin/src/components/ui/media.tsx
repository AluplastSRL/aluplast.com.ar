import type { MediaKind } from '@repo/schemas';
import { FileText, Film, ImageOff } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

/** Small picture of a row. Its row already says what it is. */
export function Thumbnail({ url }: { readonly url: string }) {
    return (
        <img
            src={url}
            alt=""
            loading="lazy"
            className="size-10 shrink-0 rounded-control border border-line bg-canvas object-cover"
        />
    );
}

/** Place of a picture that was not loaded yet. */
export function NoPicture() {
    return (
        <span className="grid size-10 shrink-0 place-items-center rounded-control border border-line border-dashed bg-canvas text-muted">
            <ImageOff aria-hidden size={18} />
        </span>
    );
}

/** What identifies a row: its picture and its name. */
export function PictureName({
    picture,
    children
}: {
    readonly picture: ReactNode;
    readonly children: ReactNode;
}) {
    return (
        <span className="flex items-center gap-3">
            {picture}
            <span className="min-w-0 break-words">{children}</span>
        </span>
    );
}

/** Picture of any file: itself if it is an image, or an icon. */
export function FilePicture({ kind, url }: { readonly kind: MediaKind; readonly url: string }) {
    if (kind === 'image') return <Thumbnail url={url} />;
    const Icon = kind === 'video' ? Film : FileText;
    return (
        <span className="grid size-10 shrink-0 place-items-center rounded-control border border-line text-muted">
            <Icon aria-hidden size={20} />
        </span>
    );
}

/** Sample of a color that has no picture. */
export function ColorSample({ color }: { readonly color: string }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 1 1"
            className="size-10 shrink-0 rounded-control border border-line"
        >
            <rect width="1" height="1" fill={color} />
        </svg>
    );
}

/** Whole picture, without cutting it. */
export function Picture({ url, alt }: { readonly url: string; readonly alt: string }) {
    return (
        <img
            src={url}
            alt={alt}
            className="max-h-60 w-full rounded-control border border-line bg-canvas object-contain"
        />
    );
}

/** Progress of something that is being sent, from 0 to 100. */
export function ProgressBar({
    label,
    ...props
}: { readonly label: string } & Pick<ComponentProps<'progress'>, 'value'>) {
    return <progress {...props} aria-label={label} max={100} className="w-full accent-primary" />;
}
